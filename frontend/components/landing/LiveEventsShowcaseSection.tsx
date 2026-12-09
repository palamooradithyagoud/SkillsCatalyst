"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, MapPin, Trophy, Building2 } from "lucide-react";
import {
  motion,
  MotionValue,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { fetchStudentEvents } from "@/lib/api/events";
import type { EventItem } from "@/types/events";

export const SHOWCASE_FALLBACK_EVENTS: EventItem[] = [
  {
    id: "showcase-ev-1",
    event_name: "Voice-First AI Hackathon India",
    conducted_by_college: "Scaler × AI Flow",
    event_link: "/explore?tab=events",
    start_date: "2026-12-12T09:00:00Z",
    end_date: "2026-12-13T18:00:00Z",
    location: "Bengaluru · Hybrid",
    category: "online",
    mode: "hybrid",
    banner_url: "/images/events-showcase/ai-hackathon-banner.jpg",
    is_hackathon: true,
    prize_pool: "₹30,00,000",
    status: "published",
  },
  {
    id: "showcase-ev-2",
    event_name: "AI Buildathon Bengaluru 2026",
    conducted_by_college: "Innovation Hub Bengaluru",
    event_link: "/explore?tab=events",
    start_date: "2026-12-18T10:00:00Z",
    end_date: "2026-12-20T18:00:00Z",
    location: "Bengaluru · Campus",
    category: "offline",
    mode: "offline",
    banner_url: "/images/events/ai_buildathon_bengaluru.jpg",
    is_hackathon: true,
    prize_pool: "₹4,50,000",
    status: "published",
  },
  {
    id: "showcase-ev-3",
    event_name: "Global DevCon Hyderabad 2026",
    conducted_by_college: "HICC Developer Guild",
    event_link: "/explore?tab=events",
    start_date: "2026-12-22T11:00:00Z",
    end_date: "2026-12-22T17:00:00Z",
    location: "Hyderabad · Hybrid",
    category: "offline",
    mode: "hybrid",
    banner_url: "/images/events/global_devcon_hyderabad.jpg",
    is_hackathon: false,
    prize_pool: "Certificates + Swags",
    status: "published",
  },
  {
    id: "showcase-ev-4",
    event_name: "Hacker House Goa 2026",
    conducted_by_college: "Founders & Builders Collective",
    event_link: "/explore?tab=events",
    start_date: "2026-12-28T09:00:00Z",
    end_date: "2026-12-29T20:00:00Z",
    location: "Goa · Campus",
    category: "offline",
    mode: "offline",
    banner_url: "/images/events/hacker_house_goa.jpg",
    is_hackathon: true,
    prize_pool: "₹2,50,000",
    status: "published",
  },
  {
    id: "showcase-ev-5",
    event_name: "Design Systems & UI Craft Jam",
    conducted_by_college: "NID × Catalyst Loft",
    event_link: "/explore?tab=events",
    start_date: "2027-01-05T10:00:00Z",
    end_date: "2027-01-05T19:00:00Z",
    location: "Mumbai · Hybrid",
    category: "online",
    mode: "hybrid",
    banner_url: "/images/events-showcase/design-jam-banner.jpg",
    is_hackathon: true,
    prize_pool: "₹1,25,000",
    status: "published",
  },
  {
    id: "showcase-ev-6",
    event_name: "Full-Stack Builders Arena 2026",
    conducted_by_college: "IIIT Hyderabad",
    event_link: "/explore?tab=events",
    start_date: "2027-01-11T09:00:00Z",
    end_date: "2027-01-12T18:00:00Z",
    location: "Hyderabad · Hybrid",
    category: "offline",
    mode: "hybrid",
    banner_url: "/images/hub/gold_trophy.png",
    is_hackathon: true,
    prize_pool: "₹3,00,000",
    status: "published",
  },
  {
    id: "showcase-ev-7",
    event_name: "Cloud & GenAI Dev Challenge",
    conducted_by_college: "BITS Pilani ACM",
    event_link: "/explore?tab=events",
    start_date: "2027-01-17T14:00:00Z",
    end_date: "2027-01-17T20:00:00Z",
    location: "Pan-India · Online",
    category: "online",
    mode: "online",
    banner_url: "/images/explore/trending-tech-stack.png",
    is_hackathon: false,
    prize_pool: "₹1,50,000",
    status: "published",
  },
];

function formatShowcaseMode(ev: EventItem): string {
  if (ev.mode === "hybrid") return "Hybrid";
  if (ev.category === "online" || ev.mode === "online") return "Online";
  return "In-Person";
}

function formatShowcaseDate(iso: string): string {
  try {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

interface EventCardBodyProps {
  event: EventItem;
}

function EventCardBody({ event }: EventCardBodyProps) {
  const modeLabel = formatShowcaseMode(event);
  return (
    <div className="w-full h-full rounded-[20px] bg-[#111317] border border-black/15 shadow-[0_22px_48px_rgba(0,0,0,0.34)] p-3.5 flex flex-col justify-between text-white select-none">
      <div className="space-y-2.5">
        {/* Top Banner (blurred ambient cover + crisp uncropped foreground poster matching EventsWidget) */}
        <div className="relative h-[88px] w-full rounded-xl bg-[#0B0D11] border border-white/[0.08] overflow-hidden">
          {event.banner_url ? (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center scale-110 blur-md opacity-45 transform-gpu will-change-transform"
                style={{ backgroundImage: `url(${event.banner_url})` }}
              />
              <div
                role="img"
                aria-label={event.event_name}
                className="relative z-10 w-full h-full bg-contain bg-no-repeat bg-center"
                style={{ backgroundImage: `url(${event.banner_url})` }}
              />
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/30">
              <Trophy className="w-7 h-7" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Mode & Category Badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#1E222B] text-white border border-white/[0.08]">
            {modeLabel}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
              event.is_hackathon
                ? "bg-[#D5FF38] text-[#0D0F12]"
                : "bg-white text-[#0D0F12]"
            }`}
          >
            {event.is_hackathon ? "Hackathon" : "Campus Event"}
          </span>
        </div>

        {/* Event Title */}
        <h3 className="text-[14.5px] font-black tracking-tight leading-snug text-white line-clamp-2 min-h-[38px]">
          {event.event_name}
        </h3>

        {/* Metadata */}
        <div className="space-y-1 text-[11px] text-neutral-300 font-medium">
          <div className="flex items-center gap-1.5 truncate">
            <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
            <span className="truncate font-semibold text-white">
              {event.conducted_by_college}
            </span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{event.location || modeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
            <span>{formatShowcaseDate(event.start_date)}</span>
          </div>
        </div>
      </div>

      {/* Prize + Action CTA */}
      <div className="pt-2.5 mt-2 border-t border-white/[0.07] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-neutral-400 font-medium">Rewards</span>
          <span className="font-extrabold text-[#D5FF38] truncate max-w-[140px]">
            {event.prize_pool || "Registrations Open"}
          </span>
        </div>
        <Link
          href="/explore?tab=events"
          className="w-full h-9 rounded-full bg-[#D5FF38] hover:bg-[#c8f232] text-[#0D0F12] text-xs font-extrabold flex items-center justify-center transition-colors"
        >
          View Event
        </Link>
      </div>
    </div>
  );
}

interface ChoreographedEventCardProps {
  event: EventItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  cardWidth: number;
  cardHeight: number;
  cardStep: number;
  glideSpan: number;
}

function ChoreographedEventCard({
  event,
  index,
  total,
  progress,
  cardWidth,
  cardHeight,
  cardStep,
  glideSpan,
}: ChoreographedEventCardProps) {
  const centerIdx = Math.floor(total / 2);
  const offset = index - centerIdx;
  const absOffset = Math.abs(offset);

  // Stacked position (Img 1 & Img 2 & Closing): center card forward, +/-1 tucked behind at +/-7deg
  const stackedX = offset === 0 ? 0 : offset === -1 ? -24 : offset === 1 ? 24 : 0;
  const stackedY = offset === 0 ? 0 : 4;
  const stackedRotate = offset === -1 ? -7 : offset === 1 ? 7 : 0;
  const stackedScale = offset === 0 ? 1 : absOffset === 1 ? 0.94 : 0.86;
  const stackedOpacity = absOffset <= 1 ? 1 : 0;
  const cardZIndex = offset === 0 ? 40 : absOffset === 1 ? 25 : 10;

  // Expanded Img 3 row -> silky constant-velocity left-to-right sweep -> fold cleanly back into stack
  const unfurledBaseX = offset * cardStep;
  const glideLeftStartX = unfurledBaseX - glideSpan;
  const glideRightEndX = unfurledBaseX + glideSpan;
  const unfurlAppearOpacity = absOffset <= 1 ? 1 : 0.45;

  const x = useTransform(
    progress,
    [0, 0.14, 0.30, 0.76, 0.90, 1],
    [stackedX, stackedX, glideLeftStartX, glideRightEndX, stackedX, stackedX]
  );

  const y = useTransform(
    progress,
    [0, 0.14, 0.30, 0.76, 0.90, 1],
    [stackedY, stackedY, 0, 0, stackedY, stackedY]
  );

  const rotate = useTransform(
    progress,
    [0, 0.14, 0.30, 0.76, 0.90, 1],
    [stackedRotate, stackedRotate, 0, 0, stackedRotate, stackedRotate]
  );

  const scale = useTransform(
    progress,
    [0, 0.14, 0.30, 0.76, 0.90, 1],
    [stackedScale, stackedScale, 1, 1, stackedScale, stackedScale * 0.96]
  );

  const opacity = useTransform(
    progress,
    [0, 0.14, 0.21, 0.29, 0.77, 0.85, 0.90, 1],
    [
      stackedOpacity,
      stackedOpacity,
      unfurlAppearOpacity,
      1,
      1,
      unfurlAppearOpacity,
      stackedOpacity,
      stackedOpacity,
    ]
  );

  return (
    <motion.div
      style={{
        width: cardWidth,
        height: cardHeight,
        x,
        y,
        rotate,
        scale,
        opacity,
        zIndex: cardZIndex,
        backfaceVisibility: "hidden",
      }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 will-change-transform transform-gpu"
    >
      <EventCardBody event={event} />
    </motion.div>
  );
}

export default function LiveEventsShowcaseSection() {
  const trackRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [events, setEvents] = useState<EventItem[]>(SHOWCASE_FALLBACK_EVENTS);
  const [viewportMetrics, setViewportMetrics] = useState({
    isCompact: false,
    isShortHeight: false,
  });

  useEffect(() => {
    const syncViewport = () => {
      setViewportMetrics({
        isCompact: window.innerWidth < 768,
        isShortHeight: window.innerHeight < 800,
      });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      fetchStudentEvents()
        .then((res) => {
          if (cancelled || !res?.events?.length) return;
          const merged = [...res.events];
          const normalizedTitles = new Set(
            merged.map((e) => e.event_name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim())
          );
          for (const fallback of SHOWCASE_FALLBACK_EVENTS) {
            if (merged.length >= 7) break;
            const normFallback = fallback.event_name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, " ")
              .trim();
            const hasVoiceDuplicate =
              normFallback.includes("voice first") &&
              Array.from(normalizedTitles).some((t) => t.includes("voice first"));
            if (!merged.some((e) => e.id === fallback.id) && !hasVoiceDuplicate) {
              merged.push(fallback);
              normalizedTitles.add(normFallback);
            }
          }
          setEvents(merged.slice(0, 7));
        })
        .catch(() => {
          // Retain fallback event deck cleanly when backend is unavailable or empty
        });
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const { isCompact, isShortHeight } = viewportMetrics;

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 145,
    damping: 30,
    mass: 0.24,
    restDelta: 0.0002,
  });

  // GPU compositor-only container clip & inner depth zoom (zero CSS width/height reflow during scroll):
  // 0.00 (Img 1 framed) -> 0.14 (Img 2 fullscreen) -> 0.80 (Img 3 fullscreen) -> 0.94..1.00 (Close back into dark charcoal frame)
  const clipInsetY = useTransform(
    smoothProgress,
    [0, 0.14, 0.80, 0.94, 1],
    [10.5, 0, 0, 10.5, 13.5]
  );
  const clipInsetX = useTransform(
    smoothProgress,
    [0, 0.14, 0.80, 0.94, 1],
    [isCompact ? 5 : 16.5, 0, 0, isCompact ? 5 : 16.5, isCompact ? 7 : 20]
  );
  const clipRadius = useTransform(
    smoothProgress,
    [0, 0.14, 0.80, 0.94, 1],
    [26, 0, 0, 26, 28]
  );
  const frameClipPath = useMotionTemplate`inset(${clipInsetY}% ${clipInsetX}% round ${clipRadius}px)`;

  const contentScale = useTransform(
    smoothProgress,
    [0, 0.14, 0.80, 0.94, 1],
    [isCompact ? 0.84 : 0.76, 1, 1, isCompact ? 0.84 : 0.76, 0.73]
  );

  const frameOpacity = useTransform(smoothProgress, [0, 0.88, 1], [1, 1, 0.88]);

  // Constant horizontal fade mask keeps center stacked cards 100% solid while softly feathering row edges
  const staticEdgeMask = isCompact
    ? "linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)"
    : "linear-gradient(to right, transparent 0%, black 11%, black 89%, transparent 100%)";

  const cardWidth = isCompact ? 222 : isShortHeight ? 236 : 254;
  const cardHeight = isCompact ? 312 : isShortHeight ? 320 : 344;
  const cardStep = cardWidth + (isCompact ? 16 : 22);
  const glideSpan = isCompact ? 160 : 250;

  if (shouldReduceMotion) {
    return (
      <section
        data-testid="live-events-showcase-section"
        className="w-full py-16 sm:py-24 px-4 sm:px-8 flex justify-center bg-[#121418]"
      >
        <div
          className="w-full max-w-6xl rounded-[26px] p-6 sm:p-12 flex flex-col items-center gap-8 overflow-hidden shadow-2xl"
          style={{
            background:
              "linear-gradient(135deg, #ECFCCB 0%, #D5FF38 48%, #77B200 100%)",
          }}
        >
          <h2 className="text-center text-2xl sm:text-4xl font-black tracking-tight text-[#0D0F12] max-w-2xl leading-tight">
            Always updated. Always ready with new events.
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            {events.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                style={{ width: cardWidth, height: cardHeight }}
              >
                <EventCardBody event={ev} />
              </div>
            ))}
          </div>
          <Link
            href="/explore?tab=events"
            className="px-6 py-2.5 rounded-full bg-[#0D0F12] text-white text-xs sm:text-sm font-bold"
          >
            View more
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={trackRef}
      data-testid="live-events-showcase-section"
      className="relative w-full h-[340vh] md:h-[390vh] bg-[#121418]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center bg-[#121418]">
        <motion.div
          data-testid="live-events-acid-card"
          style={{
            clipPath: frameClipPath,
            WebkitClipPath: frameClipPath,
            opacity: frameOpacity,
            background:
              "radial-gradient(ellipse 80% 70% at 15% 15%, rgba(244, 255, 214, 0.92) 0%, transparent 60%), linear-gradient(135deg, #E8FFB0 0%, #D5FF38 52%, #7BB800 100%)",
          }}
          className="relative w-full h-full overflow-hidden will-change-transform transform-gpu"
        >
          <motion.div
            style={{ scale: contentScale }}
            className="w-full h-full flex flex-col items-center justify-between py-6 sm:py-9 lg:py-10 px-4 sm:px-8 will-change-transform transform-gpu"
          >
            {/* Headline Row */}
            <div className="relative z-20 text-center max-w-2xl shrink-0">
              <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black tracking-tight text-[#0D0F12] leading-[1.08]">
                <span className="block">Always updated.</span>
                <span className="block">Always ready with new events.</span>
              </h2>
            </div>

            {/* Center Event Cards Choreography Stage */}
            <div
              style={{
                WebkitMaskImage: staticEdgeMask,
                maskImage: staticEdgeMask,
              }}
              className="relative w-full max-w-[1380px] flex-1 min-h-0 flex items-center justify-center my-2"
            >
              <div className="relative w-full h-[350px] flex items-center justify-center">
                {events.map((ev, idx) => (
                  <ChoreographedEventCard
                    key={`${ev.id}-${idx}`}
                    event={ev}
                    index={idx}
                    total={events.length}
                    progress={smoothProgress}
                    cardWidth={cardWidth}
                    cardHeight={cardHeight}
                    cardStep={cardStep}
                    glideSpan={glideSpan}
                  />
                ))}
              </div>
            </div>

            {/* Bottom View More Button */}
            <div className="relative z-20 shrink-0 pb-1">
              <Link
                href="/explore?tab=events"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#0D0F12] hover:bg-neutral-800 text-white text-xs sm:text-sm font-bold tracking-tight shadow-lg active:scale-[0.98] transition-colors"
              >
                View more
              </Link>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
