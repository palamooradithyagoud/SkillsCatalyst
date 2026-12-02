"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { AnimatePresence, motion } from "framer-motion";
import { SMOOTH_EASE } from "./SmoothReveal";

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

const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(135deg, #ff5f00 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #4f46e5 0%, #111827 100%)",
  "linear-gradient(135deg, #0ea5e9 0%, #0f172a 100%)",
  "linear-gradient(135deg, #db2777 0%, #1c1c1c 100%)",
  "linear-gradient(135deg, #10b981 0%, #0b0b0b 100%)",
  "linear-gradient(135deg, #a3a3a3 0%, #262626 100%)",
];

const DRAG_SMOOTHING = 14;
const VELOCITY_WINDOW = 90;
const MAX_FLICK = 9;
const STAGGER_LAG_STRENGTH = 0.85;
const MIN_FOLLOW_FRACTION = 0.6;

const clamp = (min: number, max: number, v: number) =>
  Math.min(max, Math.max(min, v));

const snapTo = (step: number, v: number) => Math.round(v / step) * step;

export interface VerticalArcLayout {
  radius: number;
  cardThickness: number;
  cardLength: number;
  step: number;
  centerX: number;
  centerY: number;
  discRadius: number;
  maxAngle: number;
}

/**
 * Computes the geometry of the Hyperiux Arc Flow Carousel rotated 90 degrees
 * anticlockwise so the circular fan curves vertically along the right edge
 * while leaving clear editorial space on the left.
 */
export function computeVerticalArcLayout(
  width: number,
  height: number,
  options?: {
    radiusRatio?: number;
    cardRatio?: number;
    minCardThickness?: number;
    maxCardThickness?: number;
    cardAspect?: number;
    overlap?: number;
    rightInsetRatio?: number;
  }
): VerticalArcLayout {
  const radiusRatio = options?.radiusRatio ?? 0.85;
  const cardRatio = options?.cardRatio ?? 0.255;
  const minCardThickness = options?.minCardThickness ?? 155;
  const maxCardThickness = options?.maxCardThickness ?? 232;
  const cardAspect = options?.cardAspect ?? 0.472;
  const overlap = options?.overlap ?? -0.04;
  const rightInsetRatio = options?.rightInsetRatio ?? 0.235;

  const isCompactViewport = width < 768;
  const cardThickness = isCompactViewport
    ? clamp(104, 150, width * 0.32)
    : clamp(minCardThickness, maxCardThickness, height * cardRatio);
  const cardLength = cardThickness / cardAspect;

  const spanDim = isCompactViewport ? width : height;
  const radius = Math.max(spanDim * radiusRatio, cardThickness * 4.2);
  const step = (cardThickness * (1 - clamp(-0.5, 0.85, overlap))) / radius;

  // Frame the full 2.12:1 UI screenshot width cleanly on the right side without touching left editorial text.
  const apexX = isCompactViewport
    ? width - Math.max(width * 0.26, cardLength * 0.56)
    : width - Math.max(width * rightInsetRatio, cardLength * 0.58);
  const centerX = apexX + radius;
  const centerY = height / 2;
  const discRadius = radius - cardLength * 0.66;

  const reach = Math.min(1, (height / 2 + cardThickness * 1.2) / radius);
  const maxAngle = Math.asin(reach) + 0.12;

  return {
    radius,
    cardThickness,
    cardLength,
    step,
    centerX,
    centerY,
    discRadius,
    maxAngle,
  };
}

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return reduce;
}

interface VerticalArcFlowSectionProps {
  items?: ArcFlowCardItem[];
  radiusRatio?: number;
  cardRatio?: number;
  minCardWidth?: number;
  maxCardWidth?: number;
  cardAspect?: number;
  overlap?: number;
  cardRadius?: number;
  smoothing?: number;
  dragSensitivity?: number;
  momentum?: number;
  snap?: boolean;
  autoRotateSpeed?: number;
  pauseOnHover?: boolean;
  showCaptions?: boolean;
  surfaceColor?: string;
}

export default function VerticalArcFlowSection({
  items: itemsInput,
  radiusRatio = 0.85,
  cardRatio = 0.255,
  minCardWidth = 155,
  maxCardWidth = 232,
  cardAspect = 0.472,
  overlap = -0.04,
  cardRadius = 10,
  smoothing = 5.5,
  dragSensitivity = 1.2,
  momentum = 1,
  snap = true,
  autoRotateSpeed = 0,
  pauseOnHover = true,
  showCaptions = false,
  surfaceColor = "#000000",
}: VerticalArcFlowSectionProps) {
  const items = useMemo(
    () => (itemsInput && itemsInput.length > 0 ? itemsInput : DEFAULT_ITEMS),
    [itemsInput]
  );
  const total = items.length;
  const reduceMotion = usePrefersReducedMotion();

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [slotCount, setSlotCount] = useState(() => Math.max(total, 14));
  const [activeIndex, setActiveIndex] = useState(0);

  const layoutRef = useRef<VerticalArcLayout>({
    radius: 970,
    cardThickness: 230,
    cardLength: 487,
    step: 0.24,
    centerX: 2070,
    centerY: 450,
    discRadius: 650,
    maxAngle: 0.85,
  });

  const activeIdxRef = useRef(0);
  const currentRef = useRef(0);
  const targetRef = useRef(0);
  const slotOffsetsRef = useRef<number[]>([]);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastYRef = useRef(0);
  const samplesRef = useRef<{ t: number; value: number }[]>([]);
  const revealRef = useRef(0);
  const revealStartRef = useRef(0);
  const hoveredRef = useRef(false);
  const hasEnteredRef = useRef(false);

  const activeItem = items[activeIndex] ?? items[0];

  const scrollToItem = useCallback(
    (idx: number) => {
      const { step } = layoutRef.current;
      if (!step || !total) return;
      const cycleSpan = total * step;
      const desiredMod = idx * step;
      const currentMod =
        ((currentRef.current % cycleSpan) + cycleSpan) % cycleSpan;
      let delta = desiredMod - currentMod;
      if (delta > cycleSpan / 2) delta -= cycleSpan;
      if (delta < -cycleSpan / 2) delta += cycleSpan;
      targetRef.current = currentRef.current + delta;
      activeIdxRef.current = idx;
      setActiveIndex(idx);
    },
    [total]
  );

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      hasEnteredRef.current = true;
      revealRef.current = 1;
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          hasEnteredRef.current = true;
        }
        setInView(entry.isIntersecting);
      },
      { rootMargin: "200px 0px" }
    );
    io.observe(el);

    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !total) return;

    const l = computeVerticalArcLayout(stage.offsetWidth, stage.offsetHeight, {
      radiusRatio,
      cardRatio,
      minCardThickness: minCardWidth,
      maxCardThickness: maxCardWidth,
      cardAspect,
      overlap,
    });
    layoutRef.current = l;
    stage.style.setProperty("--hpx-vafc-len", `${l.cardLength}px`);
    stage.style.setProperty("--hpx-vafc-thk", `${l.cardThickness}px`);

    const disc = discRef.current;
    if (disc) {
      disc.style.width = `${l.discRadius * 2}px`;
      disc.style.height = `${l.discRadius * 2}px`;
      disc.style.left = `${l.centerX - l.discRadius}px`;
      disc.style.top = `${l.centerY - l.discRadius}px`;
    }

    const needed = Math.ceil((l.maxAngle * 2) / l.step) + 2;
    setSlotCount((prev) => {
      const next = Math.max(total, Math.ceil(needed / total) * total);
      return next === prev ? prev : next;
    });
  }, [
    cardAspect,
    cardRatio,
    maxCardWidth,
    minCardWidth,
    overlap,
    radiusRatio,
    total,
  ]);

  useLayoutEffect(() => {
    measure();
    const stage = stageRef.current;
    if (!stage) return;

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [measure]);

  const active = inView && tabVisible;

  useEffect(() => {
    if (!total) return;
    if (reduceMotion) {
      revealRef.current = 1;
      hasEnteredRef.current = true;
    }

    const draw = (dt: number) => {
      const {
        radius,
        cardThickness,
        cardLength,
        step,
        centerX,
        centerY,
        maxAngle,
      } = layoutRef.current;
      const span = slotCount * step;
      const half = span / 2;
      const reveal = revealRef.current;
      const rate = draggingRef.current || reduceMotion ? DRAG_SMOOTHING : smoothing;
      const offsets = slotOffsetsRef.current;

      if (offsets.length !== slotCount) {
        offsets.length = slotCount;
        offsets.fill(currentRef.current);
      }

      for (let i = 0; i < slotCount; i += 1) {
        const card = cardRefs.current[i];
        if (!card) continue;

        if (reduceMotion) {
          offsets[i] = currentRef.current;
        } else {
          let rank = (i * step - offsets[i]) % span;
          if (rank < -half) rank += span;
          else if (rank >= half) rank -= span;

          const distance = clamp(0, 1, Math.abs(rank) / maxAngle);
          const followRate = Math.max(
            rate * (1 - distance * STAGGER_LAG_STRENGTH),
            rate * MIN_FOLLOW_FRACTION
          );
          offsets[i] +=
            (currentRef.current - offsets[i]) * (1 - Math.exp(-followRate * dt));
        }

        let angle = (i * step - offsets[i]) % span;
        if (angle < -half) angle += span;
        else if (angle >= half) angle -= span;

        if (Math.abs(angle) > maxAngle) {
          if (card.style.visibility !== "hidden") {
            card.style.visibility = "hidden";
          }
          continue;
        }

        if (card.style.visibility === "hidden") {
          card.style.visibility = "visible";
        }

        const x = centerX - radius * Math.cos(angle) - cardLength / 2;
        const y = centerY - radius * Math.sin(angle) - cardThickness / 2;

        card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}rad)`;
        card.style.zIndex = `${Math.round((angle + half) * 1e3)}`;

        const inner = innerRefs.current[i];
        if (inner && reveal < 1) {
          const delay = Math.min(1, Math.abs(angle) / maxAngle) * 0.45;
          const p = clamp(0, 1, (reveal - delay) / (1 - delay || 1));
          const eased = 1 - Math.pow(1 - p, 3);
          inner.style.opacity = `${eased}`;
          inner.style.transform = `translate3d(${(1 - eased) * cardLength * 0.35}px, 0, 0)`;
        } else if (inner && inner.style.opacity !== "1") {
          inner.style.opacity = "1";
          inner.style.transform = "translate3d(0, 0, 0)";
        }
      }
    };

    const tick = (_time: number, deltaTime: number) => {
      const dt = Math.min(deltaTime, 50) / 1e3;
      const rate = draggingRef.current || reduceMotion ? DRAG_SMOOTHING : smoothing;
      const delta = targetRef.current - currentRef.current;
      currentRef.current += delta * (1 - Math.exp(-rate * dt));
      if (Math.abs(delta) < 2e-5) currentRef.current = targetRef.current;

      if (hasEnteredRef.current && revealRef.current < 1) {
        const now = performance.now();
        if (!revealStartRef.current) revealStartRef.current = now;
        revealRef.current = Math.min(1, (now - revealStartRef.current) / 1100);
      }

      if (
        autoRotateSpeed &&
        !reduceMotion &&
        !draggingRef.current &&
        !(pauseOnHover && hoveredRef.current)
      ) {
        targetRef.current += autoRotateSpeed * dt;
      }

      const { step } = layoutRef.current;
      if (step > 0) {
        const nextIdx = ((Math.round(currentRef.current / step) % total) + total) % total;
        if (nextIdx !== activeIdxRef.current) {
          activeIdxRef.current = nextIdx;
          setActiveIndex(nextIdx);
        }
      }

      draw(dt);
    };

    draw(1);
    if (!active) return;

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [active, autoRotateSpeed, pauseOnHover, reduceMotion, slotCount, smoothing, total]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !total) return;

    const pushSample = () => {
      const now = performance.now();
      const samples = samplesRef.current;
      samples.push({ t: now, value: targetRef.current });
      while (samples.length > 2 && now - samples[0].t > VELOCITY_WINDOW) {
        samples.shift();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      draggingRef.current = true;
      pointerIdRef.current = e.pointerId;
      lastYRef.current = e.clientY;
      samplesRef.current = [{ t: performance.now(), value: targetRef.current }];
      targetRef.current = currentRef.current;
      stage.setPointerCapture(e.pointerId);
      stage.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
      const dy = e.clientY - lastYRef.current;
      lastYRef.current = e.clientY;
      targetRef.current += (dy * dragSensitivity) / layoutRef.current.radius;
      pushSample();
    };

    const endDrag = (e: PointerEvent) => {
      if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
      draggingRef.current = false;
      pointerIdRef.current = null;
      stage.style.cursor = "grab";
      if (stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
      }
      pushSample();

      let projected = targetRef.current;
      if (!reduceMotion) {
        const samples = samplesRef.current;
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = last && first ? (last.t - first.t) / 1e3 : 0;
        if (dt > 0.008) {
          const velocity = (last.value - first.value) / dt;
          projected =
            targetRef.current +
            clamp(-MAX_FLICK, MAX_FLICK, velocity / smoothing) * momentum;
        }
      }
      targetRef.current = snap
        ? snapTo(layoutRef.current.step, projected)
        : projected;
      samplesRef.current = [];
    };

    const onWheel = (e: WheelEvent) => {
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horizontal) return;
      e.preventDefault();
      targetRef.current +=
        (e.deltaX * dragSensitivity) / layoutRef.current.radius;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const { step } = layoutRef.current;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        targetRef.current += step;
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        targetRef.current -= step;
      }
    };

    const onEnter = () => {
      hoveredRef.current = true;
    };
    const onLeave = () => {
      hoveredRef.current = false;
    };

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("keydown", onKeyDown);

    return () => {
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", endDrag);
      stage.removeEventListener("pointercancel", endDrag);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("keydown", onKeyDown);
    };
  }, [dragSensitivity, momentum, reduceMotion, smoothing, snap, total]);

  const slots = Array.from({ length: slotCount }, (_, i) => ({
    slotKey: i,
    item: items[i % total],
    itemIndex: i % total,
  }));

  return (
    <section
      ref={sectionRef}
      data-testid="vertical-arc-flow-section"
      className="relative isolate z-0 w-full min-h-[840px] md:h-[900px] overflow-hidden select-none flex flex-col md:block"
      style={{
        backgroundColor: surfaceColor,
        ["--hpx-vafc-radius" as string]: `${cardRadius}px`,
      }}
    >
      {/* Left-Side Contextual Copy Anchored Opposite the Active Apex Card */}
      <div className="relative z-20 px-6 pt-12 pb-6 md:py-0 md:px-0 md:pl-12 lg:pl-20 md:h-full md:w-[46%] lg:w-[44%] md:flex md:flex-col md:justify-center pointer-events-none">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: -44 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.68, ease: SMOOTH_EASE }}
          className="max-w-[440px] space-y-5 pointer-events-auto"
        >
          {/* Module Switcher Track */}
          <div
            role="tablist"
            aria-label="Preview SkillsCatalyst workspace views"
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
                  onClick={() => scrollToItem(idx)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#D5FF38] text-[#0D0F12]"
                      : "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12] hover:text-white border border-white/[0.08]"
                  }`}
                >
                  {item.title}
                </button>
              );
            })}
          </div>

          {/* Synchronized Staggered Left-to-Right Reveal */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeItem.id}
              initial={reduceMotion ? false : { opacity: 0, x: -32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={
                reduceMotion
                  ? undefined
                  : {
                      opacity: 0,
                      x: -16,
                      transition: { duration: 0.16, ease: "easeIn" },
                    }
              }
              transition={{ duration: 0.54, ease: SMOOTH_EASE }}
              className="space-y-5"
            >
              {/* Focused Feature Copy */}
              <div className="space-y-3">
                <motion.h2
                  initial={reduceMotion ? false : { opacity: 0, x: -28 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.56, ease: SMOOTH_EASE }}
                  className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.1]"
                >
                  {activeItem.headline}
                </motion.h2>
                <motion.p
                  initial={reduceMotion ? false : { opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.56, delay: 0.06, ease: SMOOTH_EASE }}
                  className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-[54ch]"
                >
                  {activeItem.description}
                </motion.p>
              </div>

              {/* Factual Workspace Details */}
              <ul className="space-y-2.5 pl-4 border-l border-white/15">
                {activeItem.highlights.map((point, idx) => (
                  <motion.li
                    key={point}
                    initial={reduceMotion ? false : { opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.5,
                      delay: 0.11 + idx * 0.06,
                      ease: SMOOTH_EASE,
                    }}
                    className="text-xs sm:text-[13.5px] text-neutral-400 leading-snug"
                  >
                    {point}
                  </motion.li>
                ))}
              </ul>

              <motion.div
                initial={reduceMotion ? false : { opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.2, ease: SMOOTH_EASE }}
                className="pt-1 flex flex-wrap items-center gap-4"
              >
                <Link
                  href={activeItem.href}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#D5FF38] hover:bg-[#c8f232] text-[#0D0F12] text-xs sm:text-sm font-bold tracking-tight transition-colors"
                >
                  {activeItem.ctaLabel}
                </Link>
                <span className="text-xs text-neutral-500">
                  Drag cards vertically to rotate
                </span>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Right-Edge Vertical Arc Flow Interactive Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-label="Vertical arc flow carousel"
        className="relative md:absolute md:inset-0 flex-1 min-h-[440px] md:min-h-0 overflow-hidden isolate cursor-grab outline-none touch-pan-y"
      >
        <div
          ref={discRef}
          aria-hidden="true"
          className="absolute rounded-full pointer-events-none"
          style={{ backgroundColor: surfaceColor }}
        />

        {slots.map(({ slotKey, item, itemIndex }) => (
          <div
            key={slotKey}
            ref={(el) => {
              cardRefs.current[slotKey] = el;
            }}
            className="absolute top-0 left-0 will-change-transform"
            style={{
              visibility: "hidden",
              width: "var(--hpx-vafc-len)",
              height: "var(--hpx-vafc-thk)",
            }}
          >
            <div
              ref={(el) => {
                innerRefs.current[slotKey] = el;
              }}
              className="group relative w-full h-full overflow-hidden bg-[#0B0D12] border border-white/[0.14] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.65),0_2px_6px_rgba(0,0,0,0.3)]"
              style={{
                borderRadius: "var(--hpx-vafc-radius)",
                opacity: reduceMotion ? 1 : 0,
              }}
            >
              {item.src ? (
                <div
                  role="img"
                  aria-label={item.alt}
                  className="w-full h-full bg-contain bg-no-repeat bg-center bg-[#06070A] pointer-events-none select-none"
                  style={{ backgroundImage: `url(${item.src})` }}
                />
              ) : (
                <div
                  role="img"
                  aria-label={item.alt}
                  className="w-full h-full pointer-events-none select-none"
                  style={{
                    background:
                      PLACEHOLDER_GRADIENTS[
                        itemIndex % PLACEHOLDER_GRADIENTS.length
                      ],
                  }}
                />
              )}

              {showCaptions && (item.title || item.description) && (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-out"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.16) 45%, rgba(0,0,0,0.62) 100%)",
                    }}
                  />
                  <div className="absolute left-0 right-0 bottom-0 p-4 text-white pointer-events-none opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 ease-out">
                    {item.title && (
                      <p className="m-0 text-xs font-medium text-white/95">
                        {item.title}
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-1.5 text-[11px] leading-tight text-white/75 max-w-[22ch]">
                        {item.description}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
