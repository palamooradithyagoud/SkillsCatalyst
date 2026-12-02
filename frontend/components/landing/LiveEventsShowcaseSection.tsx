"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, MapPin, Trophy, Building2 } from "lucide-react";
import {
  motion,
  MotionValue,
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
                className="absolute inset-0 bg-cover bg-center scale-110 blur-md opacity-45"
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
}

function ChoreographedEventCard({
  event,
  index,
  total,
  progress,
  cardWidth,
  cardHeight,
  cardStep,
}: ChoreographedEventCardProps) {
  const centerIdx = Math.floor(total / 2);
  const offset = index - centerIdx;

  // Stacked position (Img 1 & Img 2 & Closing): center card forward, +/-1 tucked behind at +/-7deg
  const stackedX = offset === 0 ? 0 : offset === -1 ? -24 : offset === 1 ? 24 : 0;
  const stackedY = offset === 0 ? 0 : 4;
  const stackedRotate = offset === -1 ? -7 : offset === 1 ? 7 : 0;
  const stackedScale = offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.94 : 0.86;
  const stackedOpacity = Math.abs(offset) <= 1 ? 1 : 0;
  const cardZIndex = offset === 0 ? 40 : Math.abs(offset) === 1 ? 25 : 10;

  // Expanded Img 3 row -> smooth left-to-right movement on continued scroll -> fold back into stack
  const unfurledBaseX = offset * cardStep;
  const glideLeftStartX = unfurledBaseX - 300;
  const glideRightEndX = unfurledBaseX + 320;

  const x = useTransform(
    progress,
    [0, 0.16, 0.30, 0.78, 0.90, 1],
    [stackedX, stackedX, glideLeftStartX, glideRightEndX, stackedX, stackedX]
  );

  const y = useTransform(
    progress,
    [0, 0.16, 0.30, 0.78, 0.90, 1],
    [stackedY, stackedY, 0, 0, stackedY, stackedY]
  );

  const rotate = useTransform(
    progress,
    [0, 0.16, 0.30, 0.78, 0.90, 1],
    [stackedRotate, stackedRotate, 0, 0, stackedRotate, stackedRotate]
  );

  const scale = useTransform(
    progress,
    [0, 0.16, 0.30, 0.78, 0.90, 1],
    [stackedScale, stackedScale, 1, 1, stackedScale, stackedScale * 0.95]
  );

  const opacity = useTransform(
    progress,
    [0, 0.16, 0.26, 0.80, 0.90, 1],
    [stackedOpacity, stackedOpacity, 1, 1, stackedOpacity, stackedOpacity]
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
      }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 will-change-transform"
    >
      <EventCardBody event={event} />
    </motion.div>
  );
}

export default function LiveEventsShowcaseSection() {
  const trackRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [events, setEvents] = useState<EventItem[]>(SHOWCASE_FALLBACK_EVENTS);
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const syncViewport = () => {
      setIsCompact(window.innerWidth < 768);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    let cancelled = false;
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
    return () => {
      cancelled = true;
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 92,
    damping: 24,
    mass: 0.35,
  });

  // Acid Lime gradient canvas transitions:
  // 0.00 (Img 1 framed) -> 0.15 (Img 2 fullscreen) -> 0.78 (Img 3 fullscreen) -> 0.93..1.00 (Close back into dark charcoal frame)
  const frameWidth = useTransform(
    smoothProgress,
    [0, 0.15, 0.78, 0.93, 1],
    [
      isCompact ? "90vw" : "66vw",
      "100vw",
      "100vw",
      isCompact ? "90vw" : "66vw",
      isCompact ? "86vw" : "60vw",
    ]
  );

  const frameHeight = useTransform(
    smoothProgress,
    [0, 0.15, 0.78, 0.93, 1],
    [
      isCompact ? "76vh" : "78vh",
      "100vh",
      "100vh",
      isCompact ? "76vh" : "78vh",
      isCompact ? "70vh" : "70vh",
    ]
  );

  const frameRadius = useTransform(
    smoothProgress,
    [0, 0.15, 0.78, 0.93, 1],
    [26, 0, 0, 26, 28]
  );

  const frameOpacity = useTransform(
    smoothProgress,
    [0, 0.90, 1],
    [1, 1, 0.85]
  );

  const rowEdgeMaskOpacity = useTransform(
    smoothProgress,
    [0, 0.20, 0.30, 0.76, 0.88, 1],
    [0, 0, 1, 1, 0, 0]
  );

  const cardRowMask = useTransform(
    rowEdgeMaskOpacity,
    (v) => {
      if (v <= 0.08) return "none";
      const fadeSpan = isCompact ? "4%" : "11%";
      const fadeEnd = isCompact ? "96%" : "89%";
      const edgeAlpha = 1 - v * 0.95;
      return `linear-gradient(to right, rgba(0,0,0,${edgeAlpha}) 0%, black ${fadeSpan}, black ${fadeEnd}, rgba(0,0,0,${edgeAlpha}) 100%)`;
    }
  );

  const cardWidth = isCompact ? 228 : 254;
  const cardHeight = isCompact ? 324 : 344;
  const cardStep = cardWidth + (isCompact ? 16 : 22);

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
      className="relative w-full h-[360vh] md:h-[410vh] bg-[#121418]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center bg-[#121418]">
        <motion.div
          data-testid="live-events-acid-card"
          style={{
            width: frameWidth,
            height: frameHeight,
            borderRadius: frameRadius,
            opacity: frameOpacity,
            background:
              "radial-gradient(ellipse 80% 70% at 15% 15%, rgba(244, 255, 214, 0.92) 0%, transparent 60%), linear-gradient(135deg, #E8FFB0 0%, #D5FF38 52%, #7BB800 100%)",
          }}
          className="relative flex flex-col items-center justify-between py-10 sm:py-14 px-4 sm:px-8 overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.65)] will-change-transform"
        >
          {/* Headline Row */}
          <div className="relative z-20 text-center max-w-2xl pt-2">
            <h2 className="text-2xl sm:text-4xl lg:text-[44px] font-black tracking-tight text-[#0D0F12] leading-[1.1]">
              <span className="block">Always updated.</span>
              <span className="block">Always ready with new events.</span>
            </h2>
          </div>

          {/* Center Event Cards Choreography Stage */}
          <motion.div
            style={{
              WebkitMaskImage: cardRowMask,
              maskImage: cardRowMask,
            }}
            className="relative w-full max-w-[1380px] flex-1 flex items-center justify-center my-4"
          >
            <div className="relative w-full h-[360px] flex items-center justify-center">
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
                />
              ))}
            </div>
          </motion.div>

          {/* Bottom View More Button */}
          <div className="relative z-20 pb-2">
            <Link
              href="/explore?tab=events"
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#0D0F12] hover:bg-neutral-800 text-white text-xs sm:text-sm font-bold tracking-tight shadow-lg active:scale-[0.98] transition-all"
            >
              View more
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
