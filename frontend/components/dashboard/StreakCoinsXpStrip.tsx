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
  coins?: number;
  xp?: number;
  onStreakClick?: () => void;
}

const STREAK_MASCOT_CSS = `
  .sc-corner-pop {
    transform-origin: 88% 92%;
    animation: scCornerPop 0.62s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both;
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
      <style dangerouslySetInnerHTML={{ __html: STREAK_MASCOT_CSS }} />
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

/** Stacked 3D gold coins vector illustration with crisp bevel edges and sparkles. */
function CoinsStackCornerArt() {
  const uid = useId().replace(/:/g, "");
  const faceId = `scCoinFace_${uid}`;
  const rimId = `scCoinRim_${uid}`;

  return (
    <svg
      viewBox="0 0 112 104"
      aria-hidden="true"
      className="pointer-events-none select-none absolute -bottom-1 -right-1.5 w-[58px] h-[54px] sm:w-[70px] sm:h-[66px] lg:w-[88px] lg:h-[82px]"
    >
      <defs>
        <linearGradient id={faceId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE169" />
          <stop offset="0.55" stopColor="#FFB703" />
          <stop offset="1" stopColor="#F48C06" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E07A00" />
          <stop offset="0.5" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* Bottom Coin */}
      <g transform="translate(8, 22)">
        <path
          d="M22 52 v12 c0 9 14.3 16 32 16 s32 -7 32 -16 v-12 z"
          fill={`url(#${rimId})`}
          stroke="#92400E"
          strokeWidth="2"
        />
        <ellipse
          cx="54"
          cy="52"
          rx="32"
          ry="15.5"
          fill={`url(#${faceId})`}
          stroke="#B45309"
          strokeWidth="2"
        />
        <ellipse
          cx="54"
          cy="52"
          rx="22"
          ry="9.5"
          fill="none"
          stroke="#FFF3B0"
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
      </g>

      {/* Middle Coin (Offset Left) */}
      <g transform="translate(0, 6)">
        <path
          d="M18 46 v11 c0 8.8 14.3 15.5 32 15.5 s32 -6.7 32 -15.5 v-11 z"
          fill={`url(#${rimId})`}
          stroke="#92400E"
          strokeWidth="2"
        />
        <ellipse
          cx="50"
          cy="46"
          rx="32"
          ry="15.5"
          fill={`url(#${faceId})`}
          stroke="#B45309"
          strokeWidth="2"
        />
        <ellipse
          cx="50"
          cy="46"
          rx="22"
          ry="9.5"
          fill="none"
          stroke="#FFF3B0"
          strokeOpacity="0.7"
          strokeWidth="1.6"
        />
      </g>

      {/* Top Hero Coin */}
      <g transform="translate(10, -10)">
        <path
          d="M20 40 v10.5 c0 8.5 14.3 15 32 15 s32 -6.5 32 -15 v-10.5 z"
          fill={`url(#${rimId})`}
          stroke="#92400E"
          strokeWidth="2"
        />
        <ellipse
          cx="52"
          cy="40"
          rx="32"
          ry="15.5"
          fill={`url(#${faceId})`}
          stroke="#B45309"
          strokeWidth="2"
        />
        <ellipse
          cx="52"
          cy="40"
          rx="22.5"
          ry="10"
          fill="none"
          stroke="#FFF8D6"
          strokeOpacity="0.85"
          strokeWidth="1.8"
        />
        {/* Crisp Vertical Mint Slot */}
        <rect x="49.5" y="34.5" width="5" height="11" rx="2.5" fill="#B45309" fillOpacity="0.72" />
      </g>

      {/* Crisp 4-Point Glint Sparkles */}
      <path
        d="M16 32 L18 37 L23 39 L18 41 L16 46 L14 41 L9 39 L14 37 Z"
        fill="#FFB703"
      />
      <path
        d="M22 76 L23.4 79.5 L27 81 L23.4 82.5 L22 86 L20.6 82.5 L17 81 L20.6 79.5 Z"
        fill="#F59E0B"
      />
    </svg>
  );
}

/** 3D isometric Acid Lime & crisp dark-ink extruded lightning bolt for XP. */
function XpBoltCornerArt() {
  const uid = useId().replace(/:/g, "");
  const frontId = `scXpFront_${uid}`;
  const sideId = `scXpSide_${uid}`;

  return (
    <svg
      viewBox="0 0 100 108"
      aria-hidden="true"
      className="pointer-events-none select-none absolute -bottom-1 -right-1 w-[56px] h-[60px] sm:w-[68px] sm:h-[72px] lg:w-[82px] lg:h-[88px]"
    >
      <defs>
        <linearGradient id={frontId} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#EEFF82" />
          <stop offset="0.55" stopColor="#D5FF38" />
          <stop offset="1" stopColor="#A6E200" />
        </linearGradient>
        <linearGradient id={sideId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#94C200" />
          <stop offset="1" stopColor="#658800" />
        </linearGradient>
      </defs>

      {/* 3D Extruded Depth Layer */}
      <path
        d="M66 10 L30 56 H54 L46 98 L86 48 H61 Z"
        transform="translate(-6, 3.5)"
        fill={`url(#${sideId})`}
        stroke="#0F1115"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Primary Isometric Bolt Face */}
      <path
        d="M66 10 L30 56 H54 L46 98 L86 48 H61 Z"
        fill={`url(#${frontId})`}
        stroke="#0F1115"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Specular Edge Highlight */}
      <path
        d="M61.5 18.5 L38 51 H46 L60 27 Z"
        fill="#FFFFFF"
        fillOpacity="0.6"
      />

      {/* Small Kinetic Sparkle Accent */}
      <path
        d="M21 26 L22.5 29.8 L26.2 31.2 L22.5 32.7 L21 36.4 L19.5 32.7 L15.8 31.2 L19.5 29.8 Z"
        fill="#D5FF38"
        stroke="#14161B"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Three-up Streak Mascot, Coins, and XP strip rendered below Friend Recommendations on desktop and mobile. */
export default function StreakCoinsXpStrip({
  streakDays,
  coins = 0,
  xp = 0,
  onStreakClick,
}: StreakCoinsXpStripProps) {
  const safeStreak = Math.max(0, Math.floor(Number.isFinite(streakDays) ? streakDays : 0));
  const safeCoins = Math.max(0, Math.floor(Number.isFinite(coins) ? coins : 0));
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));

  const cardShell =
    "relative w-full min-w-0 overflow-hidden rounded-[20px] sm:rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200/90 dark:border-[#262830] h-[86px] sm:h-[104px] lg:h-[124px] px-3.5 sm:px-4 lg:px-5 py-3 lg:py-3.5 text-left flex flex-col justify-start";

  const streakContent = (
    <>
      <div className="relative z-10 min-w-0">
        <p className="text-[22px] sm:text-[26px] lg:text-[30px] font-black tracking-tight text-slate-900 dark:text-white leading-none tabular-nums">
          {safeStreak.toLocaleString()}
        </p>
        <p className="mt-1.5 text-[10px] sm:text-[11px] lg:text-xs font-bold tracking-[0.06em] uppercase text-slate-500 dark:text-neutral-400">
          STREAK
        </p>
      </div>
      <StreakMascotCornerArt />
    </>
  );

  return (
    <section className="w-full" aria-label="Streak, Coins, and XP progress">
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
          <div className={cardShell}>{streakContent}</div>
        )}

        {/* 2. Coins Card (Frontend Design Preview — Backend Wiring Pending) */}
        <div className={cardShell} aria-label={`${safeCoins.toLocaleString()} coins`}>
          <div className="relative z-10 min-w-0">
            <p className="text-[22px] sm:text-[26px] lg:text-[30px] font-black tracking-tight text-slate-900 dark:text-white leading-none tabular-nums">
              {safeCoins.toLocaleString()}
            </p>
            <p className="mt-1.5 text-[10px] sm:text-[11px] lg:text-xs font-bold tracking-[0.06em] uppercase text-slate-500 dark:text-neutral-400">
              COINS
            </p>
          </div>
          <CoinsStackCornerArt />
        </div>

        {/* 3. XP Card (Frontend Design Preview — Backend Wiring Pending) */}
        <div className={cardShell} aria-label={`${safeXp.toLocaleString()} XP`}>
          <div className="relative z-10 min-w-0">
            <p className="text-[22px] sm:text-[26px] lg:text-[30px] font-black tracking-tight text-slate-900 dark:text-white leading-none tabular-nums">
              {safeXp.toLocaleString()}
            </p>
            <p className="mt-1.5 text-[10px] sm:text-[11px] lg:text-xs font-bold tracking-[0.06em] uppercase text-slate-500 dark:text-neutral-400">
              XP
            </p>
          </div>
          <XpBoltCornerArt />
        </div>
      </div>
    </section>
  );
}
