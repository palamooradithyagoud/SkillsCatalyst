"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  motion,
  MotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Cpu,
  Map as MapIcon,
  Mic,
} from "lucide-react";
import RoadmapScrollShowcase from "./RoadmapScrollShowcase";

// Full continuous winding bezier route from top-right terminal (1182, 42) to bottom-left terminal (24, 2152)
const WINDING_PATH_D = [
  "M 1182 42",
  "C 1030 48, 922 86, 860 145",
  "C 800 202, 795 342, 872 346",
  "C 942 350, 945 274, 872 274",
  "C 785 274, 625 348, 505 445",
  "C 405 525, 490 660, 755 730",
  "C 905 772, 920 915, 865 1020",
  "C 810 1125, 625 1170, 465 1295",
  "C 340 1392, 625 1495, 790 1615",
  "C 860 1672, 790 1768, 455 1758",
  "C 265 1752, 245 1578, 378 1584",
  "C 475 1588, 470 1778, 430 1935",
  "C 388 2088, 225 2138, 24 2152",
].join(" ");

export interface PathMilestoneNode {
  id: string;
  stepNumber: string;
  labelLeft: string;
  labelRight: string;
  caption: string;
  icon: "compass" | "map" | "book" | "code" | "cpu" | "mic" | "briefcase";
  /** Coordinates mapped directly to viewBox="0 0 1200 2200" percentages */
  leftPct: number;
  topPct: number;
  pillOffsetClass: string;
  tileRotateClass: string;
  /** Progress fraction on the filled line (0..1) when this node reveals */
  revealAt: number;
}

export const SKILLS_PATH_MILESTONES: PathMilestoneNode[] = [
  {
    id: "choose-track",
    stepNumber: "01",
    labelLeft: "CHOOSE",
    labelRight: "TRACK",
    caption:
      "Commit to Full Stack, UI/UX, AI/ML, Systems, Cloud, or Data Engineering from day one.",
    icon: "compass",
    leftPct: 71.7,
    topPct: 6.6,
    pillOffsetClass: "translate-x-10 sm:translate-x-14 -rotate-2",
    tileRotateClass: "-rotate-6",
    revealAt: 0.0,
  },
  {
    id: "ordered-units",
    stepNumber: "02",
    labelLeft: "ORDERED",
    labelRight: "UNITS",
    caption:
      "Progress unit-by-unit through verified prerequisites instead of disconnected tutorials.",
    icon: "map",
    leftPct: 42.1,
    topPct: 20.2,
    pillOffsetClass: "-translate-x-8 sm:-translate-x-12 -rotate-2",
    tileRotateClass: "rotate-6",
    revealAt: 0.24,
  },
  {
    id: "curated-lessons",
    stepNumber: "03",
    labelLeft: "CURATED",
    labelRight: "LESSONS",
    caption:
      "Master core concepts through vetted video playlists, concise notes, and bite-sized SkillBits.",
    icon: "book",
    leftPct: 62.9,
    topPct: 33.2,
    pillOffsetClass: "translate-x-10 sm:translate-x-14 -rotate-2",
    tileRotateClass: "-rotate-6",
    revealAt: 0.37,
  },
  {
    id: "build-dsa",
    stepNumber: "04",
    labelLeft: "BUILD",
    labelRight: "& DSA",
    caption:
      "Solve company DSA sheets alongside architectural project builds that prove real capability.",
    icon: "code",
    leftPct: 72.1,
    topPct: 46.4,
    pillOffsetClass: "-translate-x-10 sm:-translate-x-14 rotate-2",
    tileRotateClass: "rotate-6",
    revealAt: 0.49,
  },
  {
    id: "catalyst-mentor",
    stepNumber: "05",
    labelLeft: "CATALYST",
    labelRight: "MENTOR",
    caption:
      "Unblock gnarly code edge cases, review system tradeoffs, and clarify doubts anytime.",
    icon: "cpu",
    leftPct: 38.8,
    topPct: 58.9,
    pillOffsetClass: "translate-x-10 sm:translate-x-14 -rotate-2",
    tileRotateClass: "-rotate-6",
    revealAt: 0.61,
  },
  {
    id: "timed-rounds",
    stepNumber: "06",
    labelLeft: "TIMED",
    labelRight: "ROUNDS",
    caption:
      "Rehearse AI technical voice interviews paired with aptitude, reasoning, and verbal sets.",
    icon: "mic",
    leftPct: 65.8,
    topPct: 73.4,
    pillOffsetClass: "-translate-x-12 sm:-translate-x-16 -rotate-2",
    tileRotateClass: "rotate-6",
    revealAt: 0.72,
  },
  {
    id: "offer-confidence",
    stepNumber: "07",
    labelLeft: "OFFER",
    labelRight: "READY",
    caption:
      "Validate your ATS resume score and walk into campus and off-campus drives prepared.",
    icon: "briefcase",
    leftPct: 35.8,
    topPct: 88.0,
    pillOffsetClass: "translate-x-10 sm:translate-x-14 -rotate-2",
    tileRotateClass: "-rotate-6",
    revealAt: 0.86,
  },
];

function MilestoneIcon({ kind }: { kind: PathMilestoneNode["icon"] }) {
  const iconClass = "w-6 h-6 lg:w-7 lg:h-7 text-[#121418] stroke-[2.25]";
  switch (kind) {
    case "compass":
      return <Compass className={iconClass} aria-hidden="true" />;
    case "map":
      return <MapIcon className={iconClass} aria-hidden="true" />;
    case "book":
      return <BookOpen className={iconClass} aria-hidden="true" />;
    case "code":
      return <Code2 className={iconClass} aria-hidden="true" />;
    case "cpu":
      return <Cpu className={iconClass} aria-hidden="true" />;
    case "mic":
      return <Mic className={iconClass} aria-hidden="true" />;
    case "briefcase":
      return <Briefcase className={iconClass} aria-hidden="true" />;
  }
}

interface DesktopPathNodeProps {
  node: PathMilestoneNode;
  lineProgress: MotionValue<number>;
  reducedMotion: boolean;
}

function DesktopPathMilestone({ node, lineProgress, reducedMotion }: DesktopPathNodeProps) {
  const isFirst = node.revealAt === 0;
  const start = Math.max(0.08, node.revealAt - 0.075);
  const end = Math.min(0.98, node.revealAt + 0.015);

  const revealOpacity = useTransform(lineProgress, [start, end], [isFirst ? 1 : 0.16, 1]);
  const revealY = useTransform(lineProgress, [start, end], [isFirst ? 0 : 18, 0]);
  const tileScale = useTransform(lineProgress, [start, end], [isFirst ? 1 : 0.88, 1]);

  return (
    <motion.div
      data-testid={`career-milestone-${node.id}`}
      style={{
        left: `${node.leftPct}%`,
        top: `${node.topPct}%`,
        opacity: reducedMotion || isFirst ? 1 : revealOpacity,
        y: reducedMotion || isFirst ? 0 : revealY,
      }}
      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none select-none will-change-transform"
    >
      <div className="flex items-center gap-2.5 lg:gap-3.5">
        <span className="px-1.5 bg-[#121418] text-[30px] lg:text-[40px] font-black uppercase tracking-tight leading-none text-[#D5FF38] whitespace-nowrap">
          {node.labelLeft}
        </span>
        {/* Two-layer flat solid square badge (outer matte olive plate + crisp acid-lime tile, zero blur/glow) */}
        <motion.div
          style={{ scale: reducedMotion || isFirst ? 1 : tileScale }}
          className={`p-1.5 rounded-2xl bg-[#2A3312] ${node.tileRotateClass} will-change-transform`}
        >
          <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-xl bg-[#D5FF38] border-2 border-[#121418] shadow-[0_3px_0_#090A0D] flex items-center justify-center">
            <MilestoneIcon kind={node.icon} />
          </div>
        </motion.div>
        <span className="px-1.5 bg-[#121418] text-[30px] lg:text-[40px] font-black uppercase tracking-tight leading-none text-[#D5FF38] whitespace-nowrap">
          {node.labelRight}
        </span>
      </div>

      {/* Tilted Flat Outlined Acid-Lime Pill */}
      <div
        className={`mt-2.5 rounded-full bg-[#121418] border border-[#D5FF38] px-5 py-2 max-w-[280px] ${node.pillOffsetClass}`}
      >
        <p className="text-[11.5px] leading-snug font-medium text-[#D5FF38]">{node.caption}</p>
      </div>
    </motion.div>
  );
}

export default function CareerPathPageView() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const routeContainerRef = useRef<HTMLDivElement>(null);
  const mobileSpineRef = useRef<HTMLDivElement>(null);

  // Scroll-linked progressive path drawing across the full winding route
  const { scrollYProgress } = useScroll({
    target: routeContainerRef,
    offset: ["start 116px", "end 72%"],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 115,
    damping: 28,
    mass: 0.25,
    restDelta: 0.0002,
  });

  // Start filled to 16% (just past Step 01 loop) at scroll=0; overshoot 1.02 at end so complex cubic bezier rounding hits the terminal ring cleanly
  const lineProgress = useTransform(smoothScroll, [0, 0.96, 1], [0.16, 1.02, 1.02]);

  // Mobile vertical spine fill progress
  const { scrollYProgress: mobileScrollProgress } = useScroll({
    target: mobileSpineRef,
    offset: ["start 75%", "end 85%"],
  });
  const smoothMobileSpine = useSpring(mobileScrollProgress, {
    stiffness: 120,
    damping: 28,
    mass: 0.25,
  });

  const handleSmoothExploreClick = () => {
    const el = document.getElementById("career-tracks");
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth", block: "start" });
    }
  };

  return (
    <div
      data-testid="career-path-page"
      className="w-full min-h-screen bg-[#121418] text-white selection:bg-[#D5FF38] selection:text-[#121418]"
    >
      {/* ── Section 1: Scroll-Filled Winding Acid-Lime Journey (Dark Charcoal matte surface, zero glow/glass) ── */}
      <section className="relative w-full max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-10 pt-24 sm:pt-28 pb-12 sm:pb-16">
        <div
          ref={routeContainerRef}
          className="relative w-full md:aspect-[1200/2200]"
        >
          {/* Left Top Editorial Hero Block */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-20 max-w-[440px] pt-2 md:pt-8"
          >
            <span className="inline-block text-xs font-extrabold tracking-[0.14em] uppercase text-[#D5FF38]">
              SKILLS CATALYST TRACKS
            </span>
            <h1 className="mt-3 text-4xl sm:text-5xl lg:text-[52px] font-black tracking-[-0.03em] leading-[1.03] text-white">
              Build real engineering readiness in order.
            </h1>
            <p className="mt-5 text-sm sm:text-base text-[#A7ACB8] leading-relaxed max-w-[42ch]">
              Follow ordered role roadmaps, curated concept lessons, DSA coding sheets, Catalyst
              Mentor feedback, and timed company interviews in one sequence.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSmoothExploreClick}
                className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#D5FF38] hover:bg-[#c5f02b] text-[#121418] text-sm font-extrabold tracking-tight transition-colors cursor-pointer"
              >
                Explore role tracks
              </button>
              <Link
                href="/roadmaps"
                className="group inline-flex items-center gap-2.5 text-sm font-bold text-[#D5FF38]"
              >
                <span className="w-11 h-11 rounded-full bg-[#D5FF38] group-hover:bg-[#c5f02b] text-[#121418] flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                </span>
                <span className="group-hover:underline">Browse all roadmaps</span>
              </Link>
            </div>
          </motion.div>

          {/* Desktop Continuous Winding Curve (Base Track + Scroll-Filled Solid Acid-Lime Foreground + 7 Scroll-Reveal Nodes) */}
          <div className="hidden md:block absolute inset-0 pointer-events-none select-none z-10">
            <svg
              viewBox="0 0 1200 2200"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              {/* Dim Olive-Lime Underlay Track (Full route visible ahead of scroll) */}
              <path
                d={WINDING_PATH_D}
                stroke="#293112"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
              />

              {/* Vivid Acid-Lime Foreground Stroke — fills progressively as user scrolls down */}
              <motion.path
                d={WINDING_PATH_D}
                stroke="#D5FF38"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                style={{ pathLength: shouldReduceMotion ? 1 : lineProgress }}
              />

              {/* Top-Right Start Terminal Ring */}
              <circle
                cx="1182"
                cy="42"
                r="8"
                fill="#121418"
                stroke="#D5FF38"
                strokeWidth="3.5"
              />

              {/* Bottom-Left End Terminal Ring */}
              <circle
                cx="24"
                cy="2152"
                r="8"
                fill="#121418"
                stroke="#D5FF38"
                strokeWidth="3.5"
              />
            </svg>

            {SKILLS_PATH_MILESTONES.map((node) => (
              <DesktopPathMilestone
                key={node.id}
                node={node}
                lineProgress={lineProgress}
                reducedMotion={shouldReduceMotion}
              />
            ))}
          </div>

          {/* Mobile Winding Vertical Timeline (Scroll-filled spine + per-step smooth reveal) */}
          <div ref={mobileSpineRef} className="md:hidden mt-12 relative pl-7 space-y-8 ml-3">
            <div
              aria-hidden="true"
              className="absolute left-0 top-2 bottom-2 w-1 bg-[#293112] rounded-full"
            />
            <motion.div
              aria-hidden="true"
              style={{ scaleY: shouldReduceMotion ? 1 : smoothMobileSpine }}
              className="absolute left-0 top-2 bottom-2 w-1 bg-[#D5FF38] rounded-full origin-top will-change-transform"
            />

            {SKILLS_PATH_MILESTONES.map((item) => (
              <motion.div
                key={item.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                className="relative space-y-2.5"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[33px] top-2.5 w-3.5 h-3.5 rounded-full bg-[#121418] border-[3px] border-[#D5FF38]"
                />
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-2xl font-black tracking-tight text-[#D5FF38]">
                    {item.labelLeft}
                  </span>
                  <div className={`p-1 rounded-xl bg-[#2A3312] ${item.tileRotateClass}`}>
                    <div className="w-10 h-10 rounded-lg bg-[#D5FF38] border-2 border-[#121418] flex items-center justify-center">
                      <MilestoneIcon kind={item.icon} />
                    </div>
                  </div>
                  <span className="text-2xl font-black tracking-tight text-[#D5FF38]">
                    {item.labelRight}
                  </span>
                </div>
                <div className="rounded-2xl bg-[#121418] border border-[#D5FF38] px-4 py-2.5">
                  <p className="text-xs leading-relaxed font-medium text-[#D5FF38]">
                    {item.caption}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Section 2: Sticky Right-to-Left Roadmap Showcase Strip -> Slow Opening Showcase Cards ── */}
      <RoadmapScrollShowcase />
    </div>
  );
}
