"use client";

import React, { useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  type MotionValue,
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

/** Deep editorial card surfaces tailored to SkillsCatalyst's dark obsidian palette. */
const CARD_SURFACES = [
  "linear-gradient(135deg, #17133B 0%, #0E0B26 56%, #070517 100%)", // 01 Deep Indigo-Midnight
  "linear-gradient(135deg, #093532 0%, #052120 56%, #021211 100%)", // 02 Deep Emerald-Teal
  "linear-gradient(135deg, #162238 0%, #0E1626 56%, #070B14 100%)", // 03 Deep Slate-Cobalt
  "linear-gradient(135deg, #2D1D0D 0%, #1B1107 56%, #0E0904 100%)", // 04 Deep Bronze-Amber
  "linear-gradient(135deg, #2B1221 0%, #1A0B14 56%, #0D050A 100%)", // 05 Deep Maroon-Plum
  "linear-gradient(135deg, #1A240E 0%, #101708 56%, #080C04 100%)", // 06 Deep Acid-Olive Obsidian
  "linear-gradient(135deg, #1C1A24 0%, #111017 56%, #09080D 100%)", // 07 Deep Graphite
];

const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(135deg, #ff5f00 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #4f46e5 0%, #111827 100%)",
  "linear-gradient(135deg, #0ea5e9 0%, #0f172a 100%)",
  "linear-gradient(135deg, #db2777 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #10b981 0%, #0b0b0b 100%)",
  "linear-gradient(135deg, #a3a3a3 0%, #262626 100%)",
];

/** Snappy spring for left-origin pop-up text reveals inside each card. */
const LEFT_POP_SPRING = {
  type: "spring" as const,
  stiffness: 350,
  damping: 23,
  mass: 0.78,
};

/**
 * Computes resting minimum scale for stacked card `index` once covered by later cards.
 * Earlier cards shrink subtly behind newer cards while keeping their top rim visible.
 */
export function computeCardTargetScale(index: number, total: number): number {
  if (total <= 1) return 1;
  const remainingAbove = Math.max(0, total - 1 - index);
  return Number(Math.max(0.82, 1 - remainingAbove * 0.025).toFixed(4));
}

interface StackedShowcaseCardProps {
  item: ArcFlowCardItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  reduceMotion: boolean;
}

function StackedShowcaseCard({
  item,
  index,
  total,
  progress,
  reduceMotion,
}: StackedShowcaseCardProps) {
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
    <div
      data-testid={`stacked-card-slot-${index}`}
      className={`sticky [--stack-base:20px] sm:[--stack-base:44px] lg:[--stack-base:64px] [--stack-step:8px] sm:[--stack-step:12px] lg:[--stack-step:16px] ${
        isLast ? "mb-0" : "mb-[14vh] sm:mb-[18vh]"
      }`}
      style={{
        top: `calc(var(--stack-base) + ${index} * var(--stack-step))`,
        zIndex: index + 1,
      }}
    >
      <motion.article
        style={{
          scale: reduceMotion ? 1 : scale,
          background: surface,
          transformOrigin: "center top",
        }}
        className="relative overflow-hidden rounded-[24px] sm:rounded-[30px] border border-white/[0.14] shadow-[0_28px_80px_-18px_rgba(0,0,0,0.85)] will-change-transform transform-gpu"
      >
        {/* Subtle Depth Dimmer As Later Cards Stack Over This Card */}
        {!reduceMotion && !isLast && (
          <motion.div
            aria-hidden="true"
            style={{ opacity: shadeOpacity }}
            className="absolute inset-0 bg-black pointer-events-none z-20"
          />
        )}

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-9 lg:gap-10 items-center p-6 sm:p-10 lg:px-14 lg:py-12 min-h-[420px] lg:min-h-[470px]">
          {/* LEFT SIDE: Copy & CTA Entering From Left Edge With Pop-Up Feel */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-4 sm:space-y-5">
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, x: -32, scale: 0.92 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={reduceMotion ? { duration: 0 } : LEFT_POP_SPRING}
              style={{ transformOrigin: "left center" }}
              className="text-xs font-medium tracking-[0.14em] tabular-nums text-white/65"
            >
              {counterLabel}
            </motion.span>

            <motion.h2
              initial={reduceMotion ? false : { opacity: 0, x: -48, scale: 0.9 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={
                reduceMotion ? { duration: 0 } : { ...LEFT_POP_SPRING, delay: 0.03 }
              }
              style={{ transformOrigin: "left center" }}
              className="text-2xl sm:text-3xl lg:text-[40px] font-bold tracking-tight text-white leading-[1.08]"
            >
              {item.headline}
            </motion.h2>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, x: -40, scale: 0.93 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={
                reduceMotion ? { duration: 0 } : { ...LEFT_POP_SPRING, delay: 0.08 }
              }
              style={{ transformOrigin: "left center" }}
              className="text-sm sm:text-[15px] text-white/78 leading-relaxed max-w-[46ch]"
            >
              {item.description}
            </motion.p>

            <motion.ul
              initial={reduceMotion ? false : { opacity: 0, x: -34, scale: 0.94 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={
                reduceMotion ? { duration: 0 } : { ...LEFT_POP_SPRING, delay: 0.13 }
              }
              style={{ transformOrigin: "left center" }}
              className="space-y-1.5 pl-3.5 border-l-2 border-[#D5FF38]/65"
            >
              {item.highlights.map((point) => (
                <li
                  key={point}
                  className="text-xs sm:text-[13px] text-white/65 leading-snug"
                >
                  {point}
                </li>
              ))}
            </motion.ul>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, x: -28, scale: 0.92 }}
              whileInView={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={
                reduceMotion ? { duration: 0 } : { ...LEFT_POP_SPRING, delay: 0.18 }
              }
              style={{ transformOrigin: "left center" }}
              className="pt-1"
            >
              <Link
                href={item.href}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#D5FF38] text-[#0D0F12] text-xs sm:text-sm font-bold tracking-tight transition-colors shadow-[0_8px_24px_rgba(0,0,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                <span>{item.ctaLabel}</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
              </Link>
            </motion.div>
          </div>

          {/* RIGHT SIDE: Framed Real Product Screenshot */}
          <div className="lg:col-span-7 flex items-center justify-center">
            <div className="relative w-full aspect-[1024/487] rounded-2xl overflow-hidden border border-white/[0.16] bg-[#06070A] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.72)]">
              {item.src ? (
                <Image
                  src={item.src}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 1024px) 92vw, 54vw"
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
          </div>
        </div>
      </motion.article>
    </div>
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
  const stackContainerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: stackContainerRef,
    offset: ["start start", "end end"],
  });

  return (
    <section
      data-testid="vertical-arc-flow-section"
      aria-label="SkillsCatalyst platform workspace showcase"
      className="relative isolate z-0 w-full py-16 sm:py-24 overflow-x-clip border-t border-white/[0.06]"
      style={{ backgroundColor: surfaceColor }}
    >
      <div
        ref={stackContainerRef}
        data-testid="stacked-cards-track"
        className="mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-8 pb-[8vh]"
      >
        {items.map((item, index) => (
          <StackedShowcaseCard
            key={item.id}
            item={item}
            index={index}
            total={total}
            progress={scrollYProgress}
            reduceMotion={reduceMotion}
          />
        ))}
      </div>
    </section>
  );
}
