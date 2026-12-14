"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  Award,
  Flame,
  RotateCw,
  ShieldCheck,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { deriveDisplayHandle, publicProfilePath } from "@/lib/validation";
import type { PublicUserSummary } from "@/types/social";
import PeerAvatar from "./PeerAvatar";

export interface InteractiveIdCardProps {
  entry: PublicUserSummary | null;
  rank: number | null;
  level: number;
  metricRanks: {
    streak: number | null;
    solved: number | null;
    xp: number | null;
  };
  socialCounts?: {
    mutual: number;
    following: number;
    followers: number;
  };
  isGuestPreview?: boolean;
}

const BARCODE_BARS = [3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 3, 1, 2, 1, 1, 2, 3, 1, 2];

/** 3D draggable & flippable lanyard ID badge inspired by Framer Interactive ID Card. */
export default function InteractiveIdCard({
  entry,
  rank,
  level,
  metricRanks,
  socialCounts,
  isGuestPreview = false,
}: InteractiveIdCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [sheenPos, setSheenPos] = useState({ x: 50, y: 28 });
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const movedDuringPointerRef = useRef(false);

  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);

  const pointerRotateX = useMotionValue(0);
  const pointerRotateY = useMotionValue(0);

  const smoothTiltX = useSpring(pointerRotateX, { stiffness: 260, damping: 22 });
  const smoothTiltY = useSpring(pointerRotateY, { stiffness: 260, damping: 22 });
  const pendulumZ = useTransform(dragX, [-80, 80], [9, -9]);
  const smoothPendulumZ = useSpring(pendulumZ, { stiffness: 220, damping: 16 });
  const strapRotate = useTransform(dragX, [-80, 80], [-14, 14]);
  const smoothStrapRotate = useSpring(strapRotate, { stiffness: 220, damping: 16 });

  if (!entry) {
    return (
      <aside className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-6 text-center space-y-3">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-lime-100 dark:bg-[#1E2411] border border-lime-300 dark:border-[#3E4C1B] flex items-center justify-center">
          <Trophy className="w-5 h-5 text-[#7CA000] dark:text-[#D5FF38]" />
        </div>
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          Interactive Member Pass
        </h3>
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          Sign in to generate your interactive SkillsCatalyst leaderboard ID badge.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#D5FF38] hover:bg-[#c5ef2a] text-black text-xs font-extrabold transition-colors"
        >
          <span>Sign In</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </aside>
    );
  }

  const handle = deriveDisplayHandle(entry.username, entry.full_name, entry.id, entry.handle);
  const totalXp = Math.max(0, entry.total_xp || 0);
  const xpWithinLevel = totalXp % 100;
  const xpToNext = 100 - xpWithinLevel;
  const passCode = `SC-${entry.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    pointerRotateY.set((relX - 0.5) * 18);
    pointerRotateX.set((0.5 - relY) * 14);
    setSheenPos({ x: Math.round(relX * 100), y: Math.round(relY * 100) });
  };

  const handlePointerLeave = () => {
    pointerRotateX.set(0);
    pointerRotateY.set(0);
    setSheenPos({ x: 50, y: 28 });
  };

  const handlePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    movedDuringPointerRef.current = false;
  };

  const handlePointerUpCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = Math.abs(e.clientX - dragOriginRef.current.x);
    const dy = Math.abs(e.clientY - dragOriginRef.current.y);
    if (dx > 6 || dy > 6) {
      movedDuringPointerRef.current = true;
    }
    dragOriginRef.current = null;
  };

  const handleCardClick = () => {
    if (movedDuringPointerRef.current) {
      movedDuringPointerRef.current = false;
      return;
    }
    setIsFlipped((prev) => !prev);
  };

  return (
    <aside className="rounded-[24px] bg-slate-50 dark:bg-[#101114] border border-slate-200 dark:border-[#262830] px-4 pb-5 pt-0 flex flex-col items-center overflow-hidden">
      {/* Top Anchor + Hanging Lanyard Strap */}
      <div className="relative flex flex-col items-center w-full pointer-events-none select-none">
        {/* Mounting Grommet */}
        <div className="w-16 h-2.5 rounded-b-lg bg-slate-300 dark:bg-[#262933] border-x border-b border-slate-400 dark:border-[#363A47]" />

        {/* Hinged Woven Fabric Lanyard Band */}
        <motion.div
          style={{ rotate: smoothStrapRotate, transformOrigin: "top center" }}
          className="relative flex flex-col items-center -mt-0.5"
        >
          <div className="w-8 h-9 bg-[#16181F] border-x border-[#2B2F3B] relative flex items-center justify-center overflow-hidden">
            <div className="w-1 h-full bg-[#D5FF38]" />
            <span className="absolute inset-0 flex items-center justify-center text-[6px] font-black tracking-[0.22em] text-neutral-300 -rotate-90 whitespace-nowrap opacity-70">
              CATALYST
            </span>
          </div>

          {/* Brushed Metallic Swivel Clasp */}
          <div className="w-6 h-5 rounded-md bg-gradient-to-b from-slate-200 to-slate-400 dark:from-[#9CA3AF] dark:to-[#4B5563] border border-slate-500 flex flex-col items-center justify-center -mt-1">
            <div className="w-3 h-1.5 rounded-full bg-slate-700 dark:bg-[#18191E]" />
          </div>
        </motion.div>
      </div>

      {/* 3D Perspective Stage */}
      <div
        style={{ perspective: "1200px" }}
        className="w-full max-w-[300px] -mt-1.5"
      >
        <motion.div
          initial={{ y: -24, rotateZ: -2, opacity: 0 }}
          animate={{ y: 0, rotateZ: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 170, damping: 14, mass: 1.05 }}
          drag
          dragConstraints={{ top: -20, bottom: 20, left: -22, right: 22 }}
          dragElastic={0.38}
          dragSnapToOrigin
          style={{
            x: dragX,
            y: dragY,
            rotateX: smoothTiltX,
            rotateY: smoothTiltY,
            rotateZ: smoothPendulumZ,
            transformStyle: "preserve-3d",
          }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerDownCapture={handlePointerDownCapture}
          onPointerUpCapture={handlePointerUpCapture}
          onClick={handleCardClick}
          className="relative cursor-grab active:cursor-grabbing touch-none select-none"
        >
          {/* Flip Container */}
          <motion.div
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
            style={{ transformStyle: "preserve-3d" }}
            className="relative w-full min-h-[364px]"
          >
            {/* ── FRONT FACE ── */}
            <div
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
              }}
              className="rounded-[22px] bg-[#14161C] border border-[#2C303D] p-4 sm:p-5 flex flex-col justify-between min-h-[364px] text-white relative overflow-hidden"
            >
              {/* Subtle Interactive Foil Sheen */}
              <div
                aria-hidden="true"
                style={{
                  background: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(213, 255, 56, 0.14), transparent 58%)`,
                }}
                className="pointer-events-none absolute inset-0"
              />

              {/* Top Punched Slot + Pass Header */}
              <div className="relative z-10 space-y-3.5">
                <div className="flex justify-center">
                  <div className="w-12 h-2.5 rounded-full bg-[#090A0D] border border-[#2C303D]" />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#D5FF38]" />
                    <span className="text-[10px] font-black tracking-[0.18em] text-neutral-300 uppercase">
                      SkillsCatalyst
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D5FF38] text-black text-[10px] font-black tracking-wide tabular-nums">
                    {rank ? `RANK #${rank}` : "MEMBER PASS"}
                  </span>
                </div>
              </div>

              {/* Center Portrait & Identity */}
              <div className="relative z-10 my-4 flex flex-col items-center text-center">
                <div className="relative p-1 rounded-[20px] border-2 border-[#D5FF38] bg-[#0B0C0F]">
                  <PeerAvatar
                    src={entry.avatar_url}
                    name={entry.full_name}
                    shape="rounded"
                    sizeClass="w-20 h-20"
                    textClass="text-2xl"
                  />
                  <span
                    title="Verified Learner"
                    className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#D5FF38] text-black border-2 border-[#14161C] flex items-center justify-center"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                </div>

                <h3 className="mt-3.5 text-base font-black text-white tracking-tight w-full truncate">
                  {entry.full_name}
                </h3>
                <p className="text-xs font-mono font-bold text-[#D5FF38] w-full truncate mt-0.5">
                  @{handle}
                </p>

                <span className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1C2029] border border-[#2F3443] text-[10.5px] font-bold text-neutral-200">
                  <Zap className="w-3 h-3 text-[#D5FF38]" />
                  <span>Level {level}</span>
                </span>
              </div>

              {/* Bottom Badge Telemetry + Barcode */}
              <div className="relative z-10 space-y-3">
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#0D0E13] border border-[#252834] p-2.5 text-center">
                  <div>
                    <p className="text-xs font-black text-white tabular-nums">{entry.streak_days}d</p>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-400">Streak</p>
                  </div>
                  <div className="border-x border-[#252834]">
                    <p className="text-xs font-black text-white tabular-nums">
                      {entry.problems_solved.toLocaleString()}
                    </p>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-400">Solved</p>
                  </div>
                  <div>
                    <p className="text-xs font-black text-[#D5FF38] tabular-nums">
                      {totalXp.toLocaleString()}
                    </p>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-400">XP</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#232632]">
                  <div className="flex items-center gap-[2px] h-4" aria-hidden="true">
                    {BARCODE_BARS.map((w, idx) => (
                      <span
                        key={idx}
                        style={{ width: `${w * 1.5}px` }}
                        className="h-full bg-neutral-400 rounded-[0.5px]"
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono font-bold tracking-wider text-neutral-400">
                    {passCode}
                  </span>
                </div>
              </div>
            </div>

            {/* ── BACK FACE ── */}
            <div
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
              }}
              className="absolute inset-0 rounded-[22px] bg-[#14161C] border border-[#D5FF38] p-5 flex flex-col justify-between text-white overflow-hidden"
            >
              <div className="space-y-3.5">
                <div className="flex justify-center">
                  <div className="w-12 h-2.5 rounded-full bg-[#090A0D] border border-[#2C303D]" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black tracking-[0.16em] text-neutral-400 uppercase">
                    Leaderboard Dossier
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#1E2411] border border-[#3E4C1B] text-[10px] font-bold text-[#D5FF38]">
                    LVL {level}
                  </span>
                </div>

                {/* Live Level Progress */}
                <div className="space-y-1.5 rounded-xl bg-[#0D0E13] border border-[#252834] p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="uppercase tracking-wider text-neutral-400">Level {level} Progress</span>
                    <span className="text-[#D5FF38] tabular-nums">{xpWithinLevel}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#1C1E26] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, xpWithinLevel)}%` }}
                      className="h-full rounded-full bg-[#D5FF38]"
                    />
                  </div>
                  <p className="text-[10px] font-medium text-neutral-400 tabular-nums">
                    {xpToNext} XP remaining to Level {level + 1}
                  </p>
                </div>

                {/* Standings Across All 3 Metrics */}
                <div className="space-y-1.5">
                  {[
                    { icon: Flame, label: "Streak Rank", rankVal: metricRanks.streak, stat: `${entry.streak_days}d`, tone: "text-amber-400" },
                    { icon: Target, label: "Solved Rank", rankVal: metricRanks.solved, stat: `${entry.problems_solved} Qs`, tone: "text-emerald-400" },
                    { icon: Award, label: "Total XP Rank", rankVal: metricRanks.xp, stat: `${totalXp.toLocaleString()} XP`, tone: "text-[#D5FF38]" },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0D0E13] border border-[#252834] text-[11px] font-bold"
                      >
                        <span className="inline-flex items-center gap-1.5 text-neutral-300">
                          <Icon className={`w-3.5 h-3.5 ${item.tone}`} />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-white tabular-nums">
                          {item.rankVal ? `#${item.rankVal}` : "—"} · {item.stat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {socialCounts && (
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-semibold text-neutral-400">
                    <div className="rounded-lg bg-[#0D0E13] border border-[#252834] py-1.5">
                      <span className="block text-xs font-black text-white tabular-nums">{socialCounts.mutual}</span>
                      Mutual
                    </div>
                    <div className="rounded-lg bg-[#0D0E13] border border-[#252834] py-1.5">
                      <span className="block text-xs font-black text-white tabular-nums">{socialCounts.following}</span>
                      Following
                    </div>
                    <div className="rounded-lg bg-[#0D0E13] border border-[#252834] py-1.5">
                      <span className="block text-xs font-black text-white tabular-nums">{socialCounts.followers}</span>
                      Followers
                    </div>
                  </div>
                )}

                <Link
                  href={publicProfilePath(entry)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#D5FF38] hover:bg-[#c5ef2a] text-black text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Open Public Card</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Explicit Controls & Gesture Hint */}
      <div className="mt-4 flex items-center justify-between gap-3 w-full max-w-[300px]">
        <span className="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
          {isGuestPreview ? "Leader preview · Sign in for yours" : "Drag to swing · Tap to flip"}
        </span>
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#2C2F3A] hover:border-[#D5FF38] text-[11px] font-bold text-slate-800 dark:text-white cursor-pointer transition-colors"
        >
          <RotateCw className="w-3 h-3" />
          <span>{isFlipped ? "Front" : "Flip ID"}</span>
        </button>
      </div>
    </aside>
  );
}
