"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  motion,
  MotionValue,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";

export interface RoadmapShowcaseCardData {
  id: string;
  title: string;
  meta: string;
  imageUrl: string;
  imageMode: "cover" | "contain";
  href: string;
  units: string[];
}

export const ROADMAP_SHOWCASE_CARDS: RoadmapShowcaseCardData[] = [
  {
    id: "ui-ux-designer",
    title: "UI/UX Designer",
    meta: "29 Units · 4 Projects",
    imageUrl: "/images/career-path/ui-ux-designer.jpg",
    imageMode: "cover",
    href: "/roadmaps/ui-ux-designer",
    units: [
      "Visual Hierarchy & Squint Checks",
      "Typography Scale & Token Grids",
      "Figma Component Architecture",
    ],
  },
  {
    id: "full-stack-dev",
    title: "Full Stack Developer",
    meta: "32 Units · 5 Projects",
    imageUrl: "/images/career-path/full-stack-dev.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "TypeScript & Component State",
      "Next.js Server & API Routes",
      "PostgreSQL Indexing & Auth",
    ],
  },
  {
    id: "cloud-devops",
    title: "Cloud & DevOps",
    meta: "24 Units · 3 Projects",
    imageUrl: "/images/career-path/cloud-devops.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "Linux Shells & Docker Builds",
      "Kubernetes Service Topology",
      "Terraform & CI Automation",
    ],
  },
  {
    id: "ai-ml-engineer",
    title: "AI & ML Engineer",
    meta: "30 Units · 4 Projects",
    imageUrl: "/images/career-path/ai-ml-engineer.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "Python & Embedding Workflows",
      "RAG Pipelines & Tool Agents",
      "Evaluation Harnesses & Serving",
    ],
  },
  {
    id: "backend-systems",
    title: "Backend Systems",
    meta: "26 Units · 4 Projects",
    imageUrl: "/images/career-path/backend-systems.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "DSA Patterns & Concurrency",
      "Redis Caching & Async Queues",
      "Observability & Fault Tolerance",
    ],
  },
  {
    id: "data-analytics",
    title: "Data Engineering",
    meta: "25 Units · 4 Projects",
    imageUrl: "/images/career-path/data-analytics.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "Analytical SQL & Windowing",
      "Streaming Ingestion & dbt",
      "Warehouse Modeling & Checks",
    ],
  },
  {
    id: "placement-prep",
    title: "Placement & DSA",
    meta: "660+ Firms · Mock Track",
    imageUrl: "/images/career-path/placement-prep.jpg",
    imageMode: "cover",
    href: "/roadmaps",
    units: [
      "Company-Wise Coding Sheets",
      "Aptitude & Logical Drills",
      "AI Technical Voice Rounds",
    ],
  },
];

// Generate sequential left-slot open windows [startOpen, fullOpen, startClose, fullClose] for all 7 cards
const CARD_COUNT = ROADMAP_SHOWCASE_CARDS.length;
const SLOT_START = 0.16;
const SLOT_STRIDE = 0.105;

const CARD_OPEN_WINDOWS: [number, number, number, number][] = ROADMAP_SHOWCASE_CARDS.map(
  (_, idx) => {
    const start = Number((SLOT_START + idx * SLOT_STRIDE).toFixed(4));
    return [
      start,
      Number((start + 0.032).toFixed(4)),
      Number((start + 0.072).toFixed(4)),
      Number((start + 0.102).toFixed(4)),
    ];
  }
);

const X_INPUT_STOPS: number[] = [
  0.0,
  0.06,
  0.14,
  ...ROADMAP_SHOWCASE_CARDS.flatMap((_, idx) => {
    const arrive = Number((SLOT_START + idx * SLOT_STRIDE).toFixed(4));
    const depart = Number((arrive + 0.072).toFixed(4));
    return [arrive, depart];
  }),
  Number((SLOT_START + (CARD_COUNT - 1) * SLOT_STRIDE + 0.102).toFixed(4)),
  1.0,
];

interface InteractiveRoadmapCardProps {
  card: RoadmapShowcaseCardData;
  index: number;
  progress: MotionValue<number>;
  cardWidth: number;
  cardHeight: number;
  cardStep: number;
  viewportWidth: number;
}

function InteractiveRoadmapCard({
  card,
  index,
  progress,
  cardWidth,
  cardHeight,
  cardStep,
  viewportWidth,
}: InteractiveRoadmapCardProps) {
  // Centered 4-slot layout base (`[-492, -164, +164, +492]` for `cardStep = 328`)
  const baseSlotX = (index - 1.5) * cardStep;
  // Final conveyor offset guaranteed to clear Card 6 completely past the left viewport edge on any screen width
  const finalExitShift = -(viewportWidth * 0.5 + (CARD_COUNT - 2.5) * cardStep + cardWidth * 0.5 + 120);

  const xOutputValues: number[] = [
    baseSlotX + 1080,
    baseSlotX + 940,
    baseSlotX,
    ...ROADMAP_SHOWCASE_CARDS.flatMap((_, idx) => {
      const slotOffset = baseSlotX - idx * cardStep;
      return [slotOffset, slotOffset];
    }),
    baseSlotX - (CARD_COUNT - 1) * cardStep - 32,
    baseSlotX + finalExitShift,
  ];

  // Conveyors across all phases: entry peek -> 4 center slits -> sequential left open per card (0..6) -> full left exit
  const x = useTransform(progress, X_INPUT_STOPS, xOutputValues);

  // Subtle tilt while entering on right edge in Stage 0, level horizontally for Stages 1 & 2
  const rotate = useTransform(progress, [0.0, 0.10, 0.14, 1.0], [-4, -1.5, 0, 0]);

  const win = CARD_OPEN_WINDOWS[index];
  const initialPeekInset = index === 0 ? 22 : 41.5;
  // Top/bottom inset clip: 41.5% creates sleek ~84px horizontal strip; 0% opens full vertical card smoothly
  const insetPct = useTransform(
    progress,
    [0, 0.11, win[0], win[1], win[2], win[3], 1],
    [initialPeekInset, 41.5, 41.5, 0, 0, 41.5, 41.5]
  );

  const cornerRadius = useTransform(
    progress,
    [0, 0.11, win[0], win[1], win[2], win[3], 1],
    [14, 10, 10, 16, 16, 10, 10]
  );

  const clipPath = useMotionTemplate`inset(${insetPct}% 0% round ${cornerRadius}px)`;

  // Reveal card header title + bottom 3 units smoothly as the card slowly opens vertically
  const detailsOpacity = useTransform(
    progress,
    [0, win[0] + 0.015, win[1], win[2] - 0.01, win[3], 1],
    [0, 0, 1, 1, 0, 0]
  );

  // Subtle top corner meta pill shown during Stage 0 right-edge peek (matching Img 1), fades cleanly before strips slide inward
  const peekTagOpacity = useTransform(
    progress,
    [0, 0.05, 0.09],
    [index === 0 ? 1 : 0, index === 0 ? 0.5 : 0, 0]
  );

  // Border switches crisp olive/charcoal -> solid #D5FF38 when opened
  const activeBorderOpacity = useTransform(
    progress,
    [0, win[0], win[1], win[2], win[3], 1],
    [0, 0, 1, 1, 0, 0]
  );

  return (
    <motion.div
      data-testid={`roadmap-choreo-card-${card.id}`}
      style={{
        width: cardWidth,
        height: cardHeight,
        x,
        rotate,
        clipPath,
        WebkitClipPath: clipPath,
        backfaceVisibility: "hidden",
      }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 will-change-transform transform-gpu"
    >
      <Link
        href={card.href}
        aria-label={`Open ${card.title} roadmap`}
        className="group relative block w-full h-full bg-[#181B21] rounded-[16px] overflow-hidden border border-[#2C313C]"
      >
        {/* Solid Acid Lime Outline Layer on Opened State (Zero Glow/Blur) */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: activeBorderOpacity }}
          className="pointer-events-none absolute inset-0 z-30 rounded-[16px] border-2 border-[#D5FF38]"
        />

        {/* Artwork Stage Filling Full Card */}
        <div className="absolute inset-0 bg-[#14171D]">
          <Image
            src={card.imageUrl}
            alt={card.title}
            width={640}
            height={1020}
            sizes="(max-width: 768px) 85vw, 380px"
            className={`w-full h-full ${
              card.imageMode === "contain"
                ? "object-contain p-8 opacity-95"
                : "object-cover opacity-95"
            } transition-transform duration-500 group-hover:scale-[1.03]`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#121418]/80 via-transparent to-[#121418]/90"
          />
        </div>

        {/* Stage 0 Right-Edge Peek Title Indicator (visible during initial peek before flattening to strip) */}
        <motion.div
          style={{ opacity: peekTagOpacity }}
          className="pointer-events-none absolute inset-x-0 top-[24%] z-25 px-5 flex items-center justify-between gap-2"
        >
          <span className="px-2.5 py-1 rounded-md bg-[#121418] border border-[#D5FF38] text-[10px] font-extrabold uppercase tracking-wider text-[#D5FF38]">
            Roadmap
          </span>
          <span className="text-xs font-black text-white truncate">{card.title}</span>
        </motion.div>

        {/* Opened Card Details: Top Roadmap Title & Bottom Unit Rows */}
        <motion.div
          style={{ opacity: detailsOpacity }}
          className="relative z-20 w-full h-full p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-2xl font-black tracking-tight text-white leading-tight">
                {card.title}
              </h3>
              <p className="mt-1 text-xs font-bold text-[#D5FF38]">{card.meta}</p>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#D5FF38] text-[#121418] flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            </span>
          </div>

          <div className="pt-2">
            {card.units.map((unitName, unitIdx) => (
              <div
                key={unitName}
                className={`py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-white/95 ${
                  unitIdx < card.units.length - 1 ? "border-b border-[#2C313C]" : ""
                }`}
              >
                <span className="truncate">{unitName}</span>
                <span className="font-mono text-[10px] font-bold text-[#D5FF38] shrink-0">
                  0{unitIdx + 1}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </Link>
    </motion.div>
  );
}

export default function RoadmapScrollShowcase() {
  const trackRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [viewport, setViewport] = useState({ width: 1440, isCompact: false, isShort: false });
  const [percentText, setPercentText] = useState(0);

  useEffect(() => {
    const sync = () => {
      setViewport({
        width: window.innerWidth,
        isCompact: window.innerWidth < 768,
        isShort: window.innerHeight < 800,
      });
    };
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 28,
    mass: 0.25,
    restDelta: 0.0002,
  });

  useMotionValueEvent(smoothProgress, "change", (latest) => {
    const next = Math.round(Math.max(0, Math.min(1, latest)) * 100);
    setPercentText((prev) => (prev === next ? prev : next));
  });

  // Heading & Progress Circle fade completely to 0 before strips sweep inward (zero text ghosting behind cards)
  const introOpacity = useTransform(smoothProgress, [0, 0.035, 0.075], [1, 1, 0]);
  const introScale = useTransform(smoothProgress, [0, 0.075], [1, 0.94]);
  const ringCircumference = 2 * Math.PI * 19;
  const ringStrokeDashoffset = useTransform(
    smoothProgress,
    [0, 1],
    [ringCircumference, 0]
  );

  // Compute responsive desktop card size so 4 slit strips match viewport proportionally
  const cardWidth = Math.max(230, Math.min(316, Math.round((viewport.width - 144) / 4)));
  const cardHeight = viewport.isShort ? 440 : 512;
  const cardStep = cardWidth + 16;

  // Compact / Reduced-Motion Clean Static Vertical Fallback
  if (shouldReduceMotion || viewport.isCompact) {
    return (
      <section
        id="career-tracks"
        data-testid="roadmap-scroll-showcase"
        className="w-full bg-[#121418] border-t border-[#262A33] py-16 px-5"
      >
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-xl mx-auto mb-10">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
              Explore roadmaps,{" "}
              <span className="font-medium text-[#D5FF38]">follow every step</span>
            </h2>
            <p className="mt-3 text-sm text-[#A7ACB8]">
              Open any role roadmap below to jump directly into structured units and projects.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {ROADMAP_SHOWCASE_CARDS.map((card) => (
              <Link
                key={card.id}
                href={card.href}
                data-testid={`roadmap-choreo-card-${card.id}`}
                className="rounded-2xl bg-[#181B21] border border-[#2C313C] hover:border-[#D5FF38] p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white">{card.title}</h3>
                    <p className="text-xs font-bold text-[#D5FF38] mt-0.5">{card.meta}</p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#D5FF38] text-[#121418] flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  </span>
                </div>
                <div className="border-t border-[#262A33] pt-3 space-y-1.5">
                  {card.units.map((u, idx) => (
                    <div
                      key={u}
                      className="flex items-center justify-between text-xs text-white/90"
                    >
                      <span>{u}</span>
                      <span className="font-mono text-[10px] font-bold text-[#D5FF38]">
                        0{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="career-tracks"
      ref={trackRef}
      data-testid="roadmap-scroll-showcase"
      className="relative w-full h-[680vh] bg-[#121418] border-t border-[#262A33]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center bg-[#121418]">
        {/* Stage 0 Center Heading + Circular Progress Indicator (Zero glow, zero glass) */}
        <motion.div
          style={{ opacity: introOpacity, scale: introScale }}
          className="relative z-10 text-center max-w-3xl px-6 pointer-events-none select-none will-change-transform transform-gpu"
        >
          <h2 className="text-4xl sm:text-6xl lg:text-[64px] font-black tracking-[-0.03em] leading-[1.04]">
            <span className="block text-white">Explore roadmaps,</span>
            <span className="block mt-1 font-medium text-[#D5FF38]">
              follow every unit
            </span>
          </h2>

          {/* Minimal Scroll Counter Circle */}
          <div className="mt-9 inline-flex items-center justify-center relative w-12 h-12">
            <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90" aria-hidden="true">
              <circle
                cx="24"
                cy="24"
                r="19"
                fill="none"
                stroke="#2B303A"
                strokeWidth="2.5"
              />
              <motion.circle
                cx="24"
                cy="24"
                r="19"
                fill="none"
                stroke="#D5FF38"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                style={{ strokeDashoffset: ringStrokeDashoffset }}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums text-white">
              {percentText}
            </span>
          </div>
        </motion.div>

        {/* Right-to-Left Sliding Slit Strips -> Slow Progressive Opening Cards */}
        <div className="absolute inset-0 z-20 pointer-events-auto">
          {ROADMAP_SHOWCASE_CARDS.map((card, idx) => (
            <InteractiveRoadmapCard
              key={card.id}
              card={card}
              index={idx}
              progress={smoothProgress}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              cardStep={cardStep}
              viewportWidth={viewport.width}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
