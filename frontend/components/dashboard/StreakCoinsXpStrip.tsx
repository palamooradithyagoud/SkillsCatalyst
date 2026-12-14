"use client";

import React, { useId } from "react";
import {
  INNER_FLAME_PATH,
  INNER_LICK_1,
  INNER_LICK_2,
  OUTER_FLAME_PATH,
} from "@/components/auth/AnimatedFlameMascot";

interface StreakCoinsXpStripProps {
  streakDays: number;
  diamonds?: number;
  xp?: number;
  onStreakClick?: () => void;
}

const STRIP_ART_CSS = `
  .sc-corner-pop {
    transform-origin: 88% 92%;
    animation: scCornerPop 0.62s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both;
  }
  .sc-corner-rise {
    transform-origin: 84% 88%;
    animation: scCornerRise 0.52s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .sc-corner-rise-diamonds {
    animation-delay: 0.26s;
  }
  .sc-corner-rise-xp {
    animation-delay: 0.32s;
  }
  .sc-corner-lick {
    transform-box: fill-box;
    transform-origin: 50% 92%;
    animation: scCornerLick 1.4s ease-in-out infinite alternate;
  }
  .sc-corner-lick-secondary {
    animation-delay: -0.6s;
    animation-duration: 1.7s;
  }
  .sc-corner-eye {
    transform-box: fill-box;
    transform-origin: center;
    animation: scCornerBlink 4.2s ease-in-out 0.74s infinite;
  }

  @keyframes scCornerPop {
    0% {
      opacity: 0;
      transform: translate(42%, 52%) scale(0.32) rotate(16deg);
    }
    58% {
      opacity: 1;
      transform: translate(-5%, -7%) scale(1.09, 0.94) rotate(-8deg);
    }
    80% {
      opacity: 1;
      transform: translate(2%, 2%) scale(0.97, 1.03) rotate(-3deg);
    }
    100% {
      opacity: 1;
      transform: translate(0, 0) scale(1) rotate(-5deg);
    }
  }

  @keyframes scCornerRise {
    0% {
      opacity: 0;
      transform: translate(22%, 28%) scale(0.68);
    }
    100% {
      opacity: 1;
      transform: translate(0, 0) scale(1);
    }
  }

  @keyframes scCornerLick {
    0% {
      transform: scaleX(0.84) scaleY(0.88) translateY(2px);
      opacity: 0.48;
    }
    100% {
      transform: scaleX(1.06) scaleY(1.08) translateY(-2px);
      opacity: 0.75;
    }
  }

  @keyframes scCornerBlink {
    0%, 2%, 9.5%, 50%, 57.5%, 100% {
      transform: scaleY(1);
    }
    4.5%, 6.5%, 52.5%, 54.5% {
      transform: scaleY(0.06);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .sc-corner-pop,
    .sc-corner-rise,
    .sc-corner-lick,
    .sc-corner-eye {
      animation: none !important;
      opacity: 1 !important;
      transform: none !important;
    }
    .sc-corner-pop {
      transform: rotate(-5deg) !important;
    }
  }
`;

/** Brand flame mascot tucked in the bottom-right corner that pops out and blinks. */
function StreakMascotCornerArt() {
  const uid = useId().replace(/:/g, "");
  const fillId = `scStreakFill_${uid}`;
  const innerId = `scStreakInner_${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -bottom-1 -right-1.5 sm:-bottom-2 sm:-right-2 lg:-bottom-3 lg:-right-2 w-[56px] h-[63px] sm:w-[68px] sm:h-[76px] lg:w-[86px] lg:h-[97px] transition-transform duration-300 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-1 group-hover:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:transform-none"
    >
      <div className="sc-corner-pop w-full h-full">
        <svg viewBox="0 0 220 248" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={fillId} x1=".15" y1=".9" x2=".83" y2=".08">
              <stop offset="0" stopColor="#ff9a16" />
              <stop offset=".55" stopColor="#ff7418" />
              <stop offset="1" stopColor="#ff5316" />
            </linearGradient>
            <linearGradient id={innerId} x1=".1" y1="1" x2=".8" y2="0">
              <stop offset="0" stopColor="#ffbd45" stopOpacity=".72" />
              <stop offset="1" stopColor="#ffd66c" stopOpacity=".12" />
            </linearGradient>
          </defs>
          <path
            d={OUTER_FLAME_PATH}
            fill={`url(#${fillId})`}
            stroke="#ef6513"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d={INNER_FLAME_PATH} fill={`url(#${innerId})`} opacity=".9" />
          <path className="sc-corner-lick" d={INNER_LICK_1} fill="#ffe08a" opacity=".65" />
          <path
            className="sc-corner-lick sc-corner-lick-secondary"
            d={INNER_LICK_2}
            fill="#ffd36a"
            opacity=".48"
          />
          {/* Expressive Mascot Eyes with Blink & Smile */}
          <g className="sc-corner-eye">
            <ellipse cx="72" cy="169" rx="22" ry="25" fill="#fff9ee" />
            <ellipse cx="74" cy="171" rx="15" ry="17" fill="#17191c" />
            <ellipse cx="69" cy="165" rx="5" ry="6" fill="#ffffff" />
          </g>
          <g className="sc-corner-eye">
            <ellipse cx="148" cy="169" rx="22" ry="25" fill="#fff9ee" />
            <ellipse cx="146" cy="171" rx="15" ry="17" fill="#17191c" />
            <ellipse cx="141" cy="165" rx="5" ry="6" fill="#ffffff" />
          </g>
          <path
            d="M95 188 C100 196 119 196 125 188"
            fill="none"
            stroke="#342317"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

interface FacetedDiamondProps {
  x: number;
  y: number;
  rotate: number;
  scale?: number;
  crownLeftId: string;
  crownTopId: string;
  crownRightId: string;
  pavLeftId: string;
  pavCenterId: string;
  pavRightId: string;
  showGlint?: boolean;
}

const DIAMOND_OUTER_PATH = "M -20 -24 H 20 L 32 -6 L 0 28 L -32 -6 Z";

/** Single multi-faceted brilliant-cut diamond with contiguous planar bevels and refraction sheen. */
function FacetedDiamond({
  x,
  y,
  rotate,
  scale = 1,
  crownLeftId,
  crownTopId,
  crownRightId,
  pavLeftId,
  pavCenterId,
  pavRightId,
  showGlint = false,
}: FacetedDiamondProps) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}>
      {/* Soft Drop Shadow for Layered Depth */}
      <path d={DIAMOND_OUTER_PATH} transform="translate(2.2, 5.2)" fill="#082F49" fillOpacity="0.34" />

      {/* Upper Crown Facets */}
      <polygon points="-32,-6 -20,-24 -11,-6" fill={`url(#${crownLeftId})`} />
      <polygon points="-20,-24 20,-24 11,-6 -11,-6" fill={`url(#${crownTopId})`} />
      <polygon points="20,-24 32,-6 11,-6" fill={`url(#${crownRightId})`} />

      {/* Lower Pavilion Facets */}
      <polygon points="-32,-6 -11,-6 0,28" fill={`url(#${pavLeftId})`} />
      <polygon points="-11,-6 11,-6 0,28" fill={`url(#${pavCenterId})`} />
      <polygon points="11,-6 32,-6 0,28" fill={`url(#${pavRightId})`} />

      {/* Crisp Internal Facet Seam Highlights */}
      <g
        fill="none"
        stroke="#F0FDFF"
        strokeOpacity="0.62"
        strokeWidth="0.95"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <line x1="-31" y1="-6" x2="31" y2="-6" />
        <polyline points="-20,-23.5 -11,-6 0,27" />
        <polyline points="20,-23.5 11,-6 0,27" />
      </g>

      {/* Outer Crisp Bevel Edge */}
      <path
        d={DIAMOND_OUTER_PATH}
        fill="none"
        stroke="#0284C7"
        strokeOpacity="0.52"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M -20 -24 H 20 L 32 -6"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />

      {/* Crisp Crown Refraction Star Glint */}
      {showGlint && (
        <path
          d="M-20 -28.5 L-18.6 -24.4 L-14.5 -23 L-18.6 -21.6 L-20 -17.5 L-21.4 -21.6 L-25.5 -23 L-21.4 -24.4 Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
      )}
    </g>
  );
}

/** Sculptural cascading 3D cyan-sapphire faceted diamonds tucked in the bottom-right corner. */
function DiamondsCornerArt() {
  const uid = useId().replace(/:/g, "");
  const crownLeftId = `scDiaCL_${uid}`;
  const crownTopId = `scDiaCT_${uid}`;
  const crownRightId = `scDiaCR_${uid}`;
  const pavLeftId = `scDiaPL_${uid}`;
  const pavCenterId = `scDiaPC_${uid}`;
  const pavRightId = `scDiaPR_${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -bottom-2 -right-2 sm:-bottom-2.5 sm:-right-2 lg:-bottom-3 lg:-right-2 w-[62px] h-[62px] sm:w-[74px] sm:h-[74px] lg:w-[92px] lg:h-[92px] transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:transform-none"
    >
      <div className="sc-corner-rise sc-corner-rise-diamonds w-full h-full">
        <svg viewBox="0 0 116 116" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={crownLeftId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#A5F3FC" />
            </linearGradient>
            <linearGradient id={crownTopId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#CFFAFE" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
            <linearGradient id={crownRightId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#38BDF8" />
              <stop offset="1" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id={pavLeftId} x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0" stopColor="#38BDF8" />
              <stop offset="1" stopColor="#0369A1" />
            </linearGradient>
            <linearGradient id={pavCenterId} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0" stopColor="#BAE6FD" />
              <stop offset="0.55" stopColor="#0EA5E9" />
              <stop offset="1" stopColor="#0369A1" />
            </linearGradient>
            <linearGradient id={pavRightId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0284C7" />
              <stop offset="1" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>

          {/* Upper-Right Peeking Companion Diamond */}
          <FacetedDiamond
            x={82}
            y={48}
            rotate={15}
            scale={0.56}
            crownLeftId={crownLeftId}
            crownTopId={crownTopId}
            crownRightId={crownRightId}
            pavLeftId={pavLeftId}
            pavCenterId={pavCenterId}
            pavRightId={pavRightId}
          />

          {/* Bottom-Right Corner Anchor Diamond */}
          <FacetedDiamond
            x={85}
            y={94}
            rotate={9}
            scale={0.68}
            crownLeftId={crownLeftId}
            crownTopId={crownTopId}
            crownRightId={crownRightId}
            pavLeftId={pavLeftId}
            pavCenterId={pavCenterId}
            pavRightId={pavRightId}
          />

          {/* Hero Foreground Brilliant-Cut Diamond */}
          <FacetedDiamond
            x={54}
            y={66}
            rotate={-12}
            scale={0.94}
            crownLeftId={crownLeftId}
            crownTopId={crownTopId}
            crownRightId={crownRightId}
            pavLeftId={pavLeftId}
            pavCenterId={pavCenterId}
            pavRightId={pavRightId}
            showGlint
          />

          {/* Crisp Crystalline Sparkles */}
          <path
            d="M21 26 L22.6 30 L26.6 31.6 L22.6 33.2 L21 37.2 L19.4 33.2 L15.4 31.6 L19.4 30 Z"
            fill="#38BDF8"
          />
          <circle cx="22" cy="84" r="2.2" fill="#7DD3FC" fillOpacity="0.9" />
        </svg>
      </div>
    </div>
  );
}

const XP_HEX_PATH =
  "M -5 -38.5 Q 0 -41 5 -38.5 L 30.5 -23.5 Q 35 -20.8 35 -15.5 L 35 15.5 Q 35 20.8 30.5 23.5 L 5 38.5 Q 0 41 -5 38.5 L -30.5 23.5 Q -35 20.8 -35 15.5 L -35 -15.5 Q -35 -20.8 -30.5 -23.5 Z";

/** Sculpted 3D Acid-Lime faceted hex power crystal with embossed lightning bolt for XP. */
function XpBoltCornerArt() {
  const uid = useId().replace(/:/g, "");
  const gemFaceId = `scXpGemFace_${uid}`;
  const gemDepthId = `scXpGemDepth_${uid}`;
  const boltId = `scXpBolt_${uid}`;
  const clipId = `scXpClip_${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -bottom-2 -right-2 sm:-bottom-2.5 sm:-right-2 lg:-bottom-3 lg:-right-2 w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] lg:w-[90px] lg:h-[90px] transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:transform-none"
    >
      <div className="sc-corner-rise sc-corner-rise-xp w-full h-full">
        <svg viewBox="0 0 116 116" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gemFaceId} x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="#DDFF4D" />
              <stop offset="0.48" stopColor="#B8F500" />
              <stop offset="1" stopColor="#72C600" />
            </linearGradient>
            <linearGradient id={gemDepthId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#78BA10" />
              <stop offset="1" stopColor="#3F6212" />
            </linearGradient>
            <linearGradient id={boltId} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#F0FFC2" />
            </linearGradient>
            <clipPath id={clipId}>
              <path d={XP_HEX_PATH} />
            </clipPath>
          </defs>

          <g transform="translate(64, 65) rotate(-10) scale(0.95)">
            {/* Soft Drop Shadow */}
            <path d={XP_HEX_PATH} transform="translate(4, 8)" fill="#1A2E05" fillOpacity="0.38" />

            {/* 3D Crystal Extruded Depth Shell */}
            <path
              d={XP_HEX_PATH}
              transform="translate(4, 5.5)"
              fill={`url(#${gemDepthId})`}
              stroke="#365314"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {/* Primary Faceted Acid-Lime Crystal Face */}
            <path
              d={XP_HEX_PATH}
              fill={`url(#${gemFaceId})`}
              stroke="#65A30D"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />

            {/* Geometric Facet Light Planes Clipped to Hex */}
            <g clipPath={`url(#${clipId})`}>
              <polygon points="-42,-24 0,0 2,-45 -42,-45" fill="#FFFFFF" fillOpacity="0.18" />
              <polygon points="0,0 42,-20 42,45 -4,45" fill="#3F6212" fillOpacity="0.24" />
              <polygon points="-24,-45 -8,-45 26,45 10,45" fill="#FFFFFF" fillOpacity="0.14" />
            </g>

            {/* Crisp Specular Edge Highlight */}
            <path
              d={XP_HEX_PATH}
              fill="none"
              stroke="#F7FFD1"
              strokeOpacity="0.72"
              strokeWidth="1.4"
            />

            {/* Sculpted Raised Lightning Bolt */}
            <path
              d="M 5 -21 L -15 3 H -2 L -7 22 L 15 -3 H 2 Z"
              transform="translate(1.8, 2.8)"
              fill="#2B4709"
              fillOpacity="0.58"
              strokeLinejoin="round"
            />
            <path
              d="M 5 -21 L -15 3 H -2 L -7 22 L 15 -3 H 2 Z"
              fill={`url(#${boltId})`}
              stroke="#4D7C0F"
              strokeOpacity="0.45"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Crisp Kinetic Sparkle Accents */}
          <path
            d="M21 26 L22.6 30 L26.6 31.6 L22.6 33.2 L21 37.2 L19.4 33.2 L15.4 31.6 L19.4 30 Z"
            fill="#C8FF1A"
            stroke="#4D7C0F"
            strokeOpacity="0.3"
            strokeWidth="0.7"
          />
          <circle cx="22" cy="82" r="2.2" fill="#9EE610" fillOpacity="0.9" />
        </svg>
      </div>
    </div>
  );
}

/** Shared numeric readout and uppercase label block for Streak, Diamonds, and XP cards. */
function StatMetricReadout({ value, label }: { value: number; label: string }) {
  return (
    <div className="relative z-10 min-w-0">
      <p className="text-[22px] sm:text-[26px] lg:text-[30px] font-black tracking-tight text-slate-900 dark:text-white leading-none tabular-nums">
        {value.toLocaleString()}
      </p>
      <p className="mt-1.5 text-[10px] sm:text-[11px] lg:text-xs font-bold tracking-[0.06em] uppercase text-slate-500 dark:text-neutral-400">
        {label}
      </p>
    </div>
  );
}

/** Three-up Streak Mascot, Diamonds, and XP strip rendered below Friend Recommendations on desktop and mobile. */
export default function StreakCoinsXpStrip({
  streakDays,
  diamonds = 0,
  xp = 0,
  onStreakClick,
}: StreakCoinsXpStripProps) {
  const safeStreak = Math.max(0, Math.floor(Number.isFinite(streakDays) ? streakDays : 0));
  const safeDiamonds = Math.max(0, Math.floor(Number.isFinite(diamonds) ? diamonds : 0));
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));

  const cardShell =
    "relative w-full min-w-0 overflow-hidden rounded-[20px] sm:rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200/90 dark:border-[#262830] h-[86px] sm:h-[104px] lg:h-[124px] px-3.5 sm:px-4 lg:px-5 py-3 lg:py-3.5 text-left flex flex-col justify-start";

  const streakContent = (
    <>
      <StatMetricReadout value={safeStreak} label="STREAK" />
      <StreakMascotCornerArt />
    </>
  );

  return (
    <section className="w-full" aria-label="Streak, Diamonds, and XP progress">
      <style dangerouslySetInnerHTML={{ __html: STRIP_ART_CSS }} />
      <div className="grid grid-cols-3 w-full gap-2.5 sm:gap-3.5">
        {/* 1. Streak Card featuring Brand Flame Mascot */}
        {onStreakClick ? (
          <button
            type="button"
            onClick={onStreakClick}
            aria-label={`${safeStreak} day streak`}
            className={`${cardShell} group hover:border-amber-400/70 dark:hover:border-amber-500/60 transition-colors cursor-pointer`}
          >
            {streakContent}
          </button>
        ) : (
          <div className={`${cardShell} group`}>{streakContent}</div>
        )}

        {/* 2. Diamonds Card (Frontend Design Preview — Backend Wiring Pending) */}
        <div
          className={`${cardShell} group`}
          aria-label={`${safeDiamonds.toLocaleString()} diamonds`}
        >
          <StatMetricReadout value={safeDiamonds} label="DIAMONDS" />
          <DiamondsCornerArt />
        </div>

        {/* 3. XP Card (Frontend Design Preview — Backend Wiring Pending) */}
        <div
          className={`${cardShell} group`}
          aria-label={`${safeXp.toLocaleString()} XP`}
        >
          <StatMetricReadout value={safeXp} label="XP" />
          <XpBoltCornerArt />
        </div>
      </div>
    </section>
  );
}
