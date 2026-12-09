"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  type MotionValue,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";

export interface ArcFlowCardItem {
  id: string;
  src?: string;
  alt: string;
  title: string;
  headline: string;
  description: string;
  highlights: [string, string];
  href: string;
  ctaLabel: string;
}

export const DEFAULT_ITEMS: ArcFlowCardItem[] = [
  {
    id: "arc-dashboard",
    src: "/images/arc-showcase/01-dashboard.jpg",
    alt: "SkillsCatalyst Dashboard overview with hackathons, roadmaps, and daily streak tracker",
    title: "Dashboard",
    headline: "Your student command center",
    description:
      "About our Dashboard: launch structured roadmaps, video courses, coding sheets, and live hackathons from one home workspace while tracking daily check-ins and trending skills.",
    highlights: [
      "Direct launchpad tiles for Roadmaps, Learn, Practice, and Scholarships",
      "Daily mood and streak check-in calendar alongside Game Zone and Trending Skills",
    ],
    href: "/dashboard",
    ctaLabel: "Open Dashboard",
  },
  {
    id: "arc-roadmaps",
    src: "/images/arc-showcase/02-roadmaps.png",
    alt: "Interactive UI/UX Designer roadmap tree with AI design studio units",
    title: "Roadmaps",
    headline: "Visual paths from unit one to mastery",
    description:
      "Follow role-based learning paths broken into clear units, key industry tools, salary benchmarks, and hands-on studio lessons built into every milestone.",
    highlights: [
      "Interactive unit tree covering setup, visual hierarchy, and AI design studio labs",
      "Progress ring, Key Tools overview, and direct Continue Learning entry point",
    ],
    href: "/roadmaps/ui-ux-designer",
    ctaLabel: "Explore Roadmaps",
  },
  {
    id: "arc-learn",
    src: "/images/arc-showcase/03-learn.jpg",
    alt: "Curated Learning playlists filtered by topic and language",
    title: "Learn",
    headline: "Curated video tracks without the clutter",
    description:
      "Search vetted playlists across UI Design, Python, React, DSA, and Machine Learning filtered cleanly by language and domain.",
    highlights: [
      "Topic pills and instant search across verified multi-video courses",
      "Clean playlist progress tracking across every selected engineering stack",
    ],
    href: "/learning",
    ctaLabel: "Browse Playlists",
  },
  {
    id: "arc-practice",
    src: "/images/arc-showcase/04-practice.jpg",
    alt: "DSA Problem Arena, Striver A2Z, and company interview prep sheets",
    title: "Practice",
    headline: "Company sheets and structured DSA drills",
    description:
      "Work through beginner logic roadmaps, curated DSA sheets, and real company-tagged problem lists tailored for technical interview rounds.",
    highlights: [
      "Striver A2Z, Penguin DSA, and Shradha 30-Day structured sheets",
      "Beginner Coding Roadmap and 660+ tech firm interview questions",
    ],
    href: "/practice",
    ctaLabel: "Start Practice",
  },
  {
    id: "arc-placement",
    src: "/images/arc-showcase/05-placement.jpg",
    alt: "Placement and Career Acceleration hub for aptitude, reasoning, and AI interviews",
    title: "Placement",
    headline: "Every interview stage in one hub",
    description:
      "Prepare quantitative aptitude, logical reasoning, verbal ability, ATS resume scans, and AI interview rounds from one coordinated workspace.",
    highlights: [
      "Interactive domain carousel for Resume Review, Aptitude, Reasoning, and Verbal",
      "Dedicated timed test drills and competitive readiness modules",
    ],
    href: "/career/aptitude",
    ctaLabel: "Open Prep Hub",
  },
  {
    id: "arc-trending",
    src: "/images/arc-showcase/06-trending.jpg",
    alt: "Trending tech stacks and structured skill tracks on SkillsCatalyst",
    title: "Trending",
    headline: "Follow the skills teams hire for now",
    description:
      "Track high-demand engineering stacks grouped across Programming, Web Development, and Data Analysis from beginner foundations to production tooling.",
    highlights: [
      "Focused tracks covering Python, FastAPI, React JS, Node.js, MongoDB, and SQL",
      "Skill difficulty badges helping you sequence what to learn next",
    ],
    href: "/explore?tab=trending",
    ctaLabel: "Explore Trending",
  },
  {
    id: "arc-skillbits",
    src: "/images/arc-showcase/07-skillbits.png",
    alt: "SkillBits bite-sized interactive microlearning feed",
    title: "SkillBits",
    headline: "Quick visual explainers when time is tight",
    description:
      "Pick up practical career, scholarship, and technical concepts in short swipeable reels designed for consistent daily momentum.",
    highlights: [
      "Bite-sized vertical cards covering eligibility, skills, and core fundamentals",
      "Keyboard arrows and quick completion tracking across each 6-part bite",
    ],
    href: "/skillbits",
    ctaLabel: "Watch SkillBits",
  },
];

/** Rich dark backdrop gradients exclusively framing each right-side screenshot card. */
const CARD_SURFACES = [
  "linear-gradient(135deg, #211B52 0%, #120F34 55%, #09071C 100%)", // 01 Deep Indigo-Midnight
  "linear-gradient(135deg, #0D4742 0%, #072B29 55%, #031514 100%)", // 02 Deep Emerald-Teal
  "linear-gradient(135deg, #1B2C4A 0%, #101A2F 55%, #080D1A 100%)", // 03 Deep Cobalt-Slate
  "linear-gradient(135deg, #3D2610 0%, #241608 55%, #120B04 100%)", // 04 Deep Bronze-Amber
  "linear-gradient(135deg, #3A162B 0%, #210C19 55%, #11060C 100%)", // 05 Deep Plum-Maroon
  "linear-gradient(135deg, #233212 0%, #151F0A 55%, #0A0F05 100%)", // 06 Deep Olive-Lime
  "linear-gradient(135deg, #252233 0%, #151420 55%, #0B0A11 100%)", // 07 Deep Graphite
];

const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(135deg, #ff5f00 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #4f46e5 0%, #111827 100%)",
  "linear-gradient(135deg, #0ea5e9 0%, #0f172a 100%)",
  "linear-gradient(135deg, #db2777 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #10b981 0%, #0b0b0b 100%)",
  "linear-gradient(135deg, #a3a3a3 0%, #262626 100%)",
];

/** Snappy spring making text pop smoothly outward from the left edge on scroll. */
const LEFT_POP_SPRING = {
  type: "spring" as const,
  stiffness: 370,
  damping: 21,
  mass: 0.76,
};

/**
 * Computes resting minimum scale for stacked image card `index` once covered by newer cards.
 */
export function computeCardTargetScale(index: number, total: number): number {
  if (total <= 1) return 1;
  const remainingAbove = Math.max(0, total - 1 - index);
  return Number(Math.max(0.84, 1 - remainingAbove * 0.024).toFixed(4));
}

/**
 * Resolves which stacked card should drive left-side text based on flow-anchor top positions
 * relative to the viewport trigger line.
 */
export function resolveActiveAnchorIndex(
  anchorTops: number[],
  triggerY: number
): number {
  if (anchorTops.length === 0) return 0;
  let active = 0;
  for (let i = 0; i < anchorTops.length; i += 1) {
    if (anchorTops[i] <= triggerY) {
      active = i;
    }
  }
  return active;
}

interface RightStackedImageCardProps {
  item: ArcFlowCardItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reduceMotion: boolean;
  setAnchorRef: (idx: number, el: HTMLDivElement | null) => void;
}

function RightStackedImageCard({
  item,
  index,
  total,
  progress,
  reduceMotion,
  setAnchorRef,
}: RightStackedImageCardProps) {
  const isLast = index === total - 1;
  const rangeStart = total > 1 ? (index / total) * 0.92 : 0;
  const targetScale = computeCardTargetScale(index, total);

  const scale = useTransform(progress, [rangeStart, 1], [1, targetScale]);
  const shadeOpacity = useTransform(
    progress,
    [rangeStart, Math.min(1, rangeStart + 1 / Math.max(total, 1))],
    [0, isLast ? 0 : 0.34]
  );

  const surface = CARD_SURFACES[index % CARD_SURFACES.length];
  const counterLabel = `${String(index + 1).padStart(2, "0")} / ${String(
    total
  ).padStart(2, "0")}`;

  return (
    <>
      {/* Non-sticky flow anchor directly inside rightTrackRef to trigger synced left pop-up text */}
      <div
        ref={(el) => setAnchorRef(index, el)}
        aria-hidden="true"
        className="h-0 w-full pointer-events-none"
      />

      {/* Mobile inline text above each right colored card frame (< lg viewports) */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, x: -40, scale: 0.92 }}
        whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={reduceMotion ? { duration: 0 } : LEFT_POP_SPRING}
        style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
        className="lg:hidden mb-4 space-y-2.5 px-1"
      >
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-semibold tabular-nums text-[#D5FF38]">
            {counterLabel}
          </span>
          <span className="text-neutral-400">{item.title}</span>
        </div>
        <h3 className="text-2xl font-bold tracking-tight text-white leading-[1.1]">
          {item.headline}
        </h3>
        <p className="text-sm text-neutral-300 leading-relaxed">
          {item.description}
        </p>
        <Link
          href={item.href}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#D5FF38] text-[#0D0F12] text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
        >
          <span>{item.ctaLabel}</span>
          <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
        </Link>
      </motion.div>

      {/* Direct sticky child of rightTrackRef so cards stack smoothly across full track height */}
      <div
        data-testid={`stacked-card-slot-${index}`}
        className={`lg:sticky [--stack-base:20vh] [--stack-step:14px] ${
          isLast ? "mb-0" : "mb-[18vh] sm:mb-[24vh]"
        }`}
        style={{
          top: `calc(var(--stack-base) + ${index} * var(--stack-step))`,
          zIndex: index + 1,
        }}
      >
        <motion.div
          style={{
            scale: reduceMotion ? 1 : scale,
            background: surface,
            transformOrigin: "center top",
          }}
          className="relative overflow-hidden rounded-[22px] sm:rounded-[28px] border border-white/[0.16] p-4 sm:p-7 lg:p-9 shadow-[0_28px_80px_-18px_rgba(0,0,0,0.88)] will-change-transform transform-gpu"
        >
          {/* Subtle top inner gloss accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
          />

          {/* Subtle depth dimmer as subsequent cards stack over this card */}
          {!reduceMotion && !isLast && (
            <motion.div
              aria-hidden="true"
              style={{ opacity: shadeOpacity }}
              className="hidden lg:block absolute inset-0 bg-black pointer-events-none z-20"
            />
          )}

          {/* Crisp Framed Widescreen Workspace Screenshot */}
          <div className="relative z-10 w-full aspect-[1024/487] rounded-xl sm:rounded-2xl overflow-hidden border border-white/[0.16] bg-[#06070A] shadow-[0_22px_54px_-12px_rgba(0,0,0,0.78)]">
            {item.src ? (
              <Image
                src={item.src}
                alt={item.alt}
                fill
                sizes="(max-width: 1024px) 94vw, 56vw"
                priority={index === 0}
                className="object-contain select-none"
              />
            ) : (
              <div
                role="img"
                aria-label={item.alt}
                className="w-full h-full select-none"
                style={{
                  background:
                    PLACEHOLDER_GRADIENTS[
                      index % PLACEHOLDER_GRADIENTS.length
                    ],
                }}
              />
            )}
          </div>
        </motion.div>
      </div>
    </>
  );
}

interface VerticalArcFlowSectionProps {
  items?: ArcFlowCardItem[];
  surfaceColor?: string;
}

export default function VerticalArcFlowSection({
  items: itemsInput,
  surfaceColor = "#000000",
}: VerticalArcFlowSectionProps) {
  const items = useMemo(
    () => (itemsInput && itemsInput.length > 0 ? itemsInput : DEFAULT_ITEMS),
    [itemsInput]
  );
  const total = items.length;
  const reduceMotion = Boolean(useReducedMotion());

  const rightTrackRef = useRef<HTMLDivElement>(null);
  const leftStageRef = useRef<HTMLDivElement>(null);
  const anchorRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasLeftEntered = useInView(leftStageRef, { once: true, amount: 0.12 });
  const leftReady = hasLeftEntered || reduceMotion;

  const [activeIndex, setActiveIndex] = useState(0);

  const setAnchorRef = useCallback((idx: number, el: HTMLDivElement | null) => {
    anchorRefs.current[idx] = el;
  }, []);

  const { scrollYProgress } = useScroll({
    target: rightTrackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", () => {
    if (typeof window === "undefined" || total <= 1 || window.innerWidth < 1024) return;
    const tops = items.map(
      (_, i) => anchorRefs.current[i]?.getBoundingClientRect().top ?? Infinity
    );
    const triggerY = window.innerHeight * 0.48;
    const nextIdx = resolveActiveAnchorIndex(tops, triggerY);
    setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
  });

  const jumpToCard = useCallback(
    (idx: number) => {
      const targetAnchor = anchorRefs.current[idx];
      setActiveIndex(idx);
      if (targetAnchor && typeof window !== "undefined") {
        const targetTop =
          window.scrollY +
          targetAnchor.getBoundingClientRect().top -
          window.innerHeight * 0.22;
        window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
      }
    },
    []
  );

  const activeItem = items[activeIndex] ?? items[0];

  return (
    <section
      data-testid="vertical-arc-flow-section"
      aria-label="SkillsCatalyst platform workspace showcase"
      className="relative isolate z-0 w-full py-16 sm:py-24 overflow-x-clip border-t border-white/[0.06]"
      style={{ backgroundColor: surfaceColor }}
    >
      <div className="mx-auto w-full max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-14 items-start">
          {/* LEFT SIDE (Desktop Sticky): Text Directly on Black Canvas Popping From Left on Scroll */}
          <div
            ref={leftStageRef}
            data-testid="left-popup-text-column"
            className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-0 lg:h-screen lg:self-start flex-col justify-center z-20"
          >
            <motion.div
              initial={
                reduceMotion ? false : { opacity: 0, x: -60, scale: 0.9 }
              }
              animate={
                leftReady
                  ? { opacity: 1, x: 0, scale: 1 }
                  : { opacity: 0, x: -60, scale: 0.9 }
              }
              transition={reduceMotion ? { duration: 0 } : LEFT_POP_SPRING}
              style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
              className="space-y-6"
            >
              {/* Module Switcher Pills + Counter */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="tablist"
                  aria-label="Jump to SkillsCatalyst workspace view"
                  className="flex flex-wrap gap-1.5"
                >
                  {items.map((item, idx) => {
                    const isSelected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => jumpToCard(idx)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
                          isSelected
                            ? "bg-[#D5FF38] text-[#0D0F12] font-semibold"
                            : "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12] hover:text-white border border-white/[0.08]"
                        }`}
                      >
                        {item.title}
                      </button>
                    );
                  })}
                </div>
                <span
                  className="text-xs font-medium tabular-nums text-neutral-400"
                  aria-live="polite"
                >
                  {String(activeIndex + 1).padStart(2, "0")} /{" "}
                  {String(total).padStart(2, "0")}
                </span>
              </div>

              {/* Pop-Up Animated Text Block Triggered Every Scroll Step */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeItem.id}
                  initial={
                    reduceMotion ? false : { opacity: 0, x: -56, scale: 0.88 }
                  }
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={
                    reduceMotion
                      ? undefined
                      : {
                          opacity: 0,
                          x: -24,
                          scale: 0.94,
                          transition: { duration: 0.14, ease: "easeIn" },
                        }
                  }
                  transition={reduceMotion ? { duration: 0 } : LEFT_POP_SPRING}
                  style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
                  className="space-y-5"
                >
                  <motion.h2
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, x: -52, scale: 0.88 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...LEFT_POP_SPRING, delay: 0 }
                    }
                    style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
                    className="text-3xl xl:text-[44px] font-bold tracking-tight text-white leading-[1.08]"
                  >
                    {activeItem.headline}
                  </motion.h2>

                  <motion.p
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, x: -44, scale: 0.91 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...LEFT_POP_SPRING, delay: 0.04 }
                    }
                    style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
                    className="text-sm xl:text-base text-neutral-300 leading-relaxed max-w-[48ch]"
                  >
                    {activeItem.description}
                  </motion.p>

                  <motion.ul
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, x: -38, scale: 0.92 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...LEFT_POP_SPRING, delay: 0.09 }
                    }
                    style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
                    className="space-y-2 pl-4 border-l-2 border-[#D5FF38]/65"
                  >
                    {activeItem.highlights.map((point) => (
                      <li
                        key={point}
                        className="text-xs xl:text-[13.5px] text-neutral-400 leading-snug"
                      >
                        {point}
                      </li>
                    ))}
                  </motion.ul>

                  <motion.div
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, x: -30, scale: 0.9 }
                    }
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { ...LEFT_POP_SPRING, delay: 0.14 }
                    }
                    style={{
          transformOrigin: "left center",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
        }}
                    className="pt-1"
                  >
                    <Link
                      href={activeItem.href}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#D5FF38] text-[#0D0F12] text-xs xl:text-sm font-bold tracking-tight transition-colors shadow-[0_8px_24px_rgba(0,0,0,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    >
                      <span>{activeItem.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
                    </Link>
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* RIGHT SIDE: Stacked Colored Image Cards (Images Keep Rich Background Frame) */}
          <div
            ref={rightTrackRef}
            data-testid="stacked-cards-track"
            className="lg:col-span-7 pb-[12vh]"
          >
            {items.map((item, index) => (
              <RightStackedImageCard
                key={item.id}
                item={item}
                index={index}
                total={total}
                progress={scrollYProgress}
                reduceMotion={reduceMotion}
                setAnchorRef={setAnchorRef}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
