"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, Crown, Flame, Target, Trophy, Zap } from "lucide-react";

import { deriveDisplayHandle, publicProfilePath } from "@/lib/validation";
import type { PublicUserSummary } from "@/types/social";
import PeerAvatar from "./PeerAvatar";
import InteractiveIdCard from "./InteractiveIdCard";

export type LeaderboardMetric = "streak" | "solved" | "xp";

interface MetricConfig {
  id: LeaderboardMetric;
  label: string;
  readScore: (entry: PublicUserSummary) => number;
  formatValue: (val: number) => string;
  secondaryValue: (entry: PublicUserSummary) => string;
}

const METRICS: MetricConfig[] = [
  {
    id: "streak",
    label: "Streak",
    readScore: (e) => Math.max(0, e.streak_days || 0),
    formatValue: (v) => `${v.toLocaleString()}d`,
    secondaryValue: (e) => `${(e.total_xp || 0).toLocaleString()} XP`,
  },
  {
    id: "solved",
    label: "Solved Qs",
    readScore: (e) => Math.max(0, e.problems_solved || 0),
    formatValue: (v) => `${v.toLocaleString()} Qs`,
    secondaryValue: (e) => `${Math.max(0, e.streak_days || 0)}d streak`,
  },
  {
    id: "xp",
    label: "Total XP",
    readScore: (e) => Math.max(0, e.total_xp || 0),
    formatValue: (v) => `${v.toLocaleString()} XP`,
    secondaryValue: (e) => `${Math.max(0, e.problems_solved || 0)} Qs`,
  },
];

const PAGE_SIZE = 15;

const PODIUM_STYLES: Record<
  1 | 2 | 3,
  { badgeBg: string; ringClass: string; borderTop: string; heightClass: string; badgeText: string; delay: number }
> = {
  1: {
    badgeBg: "#F5B301",
    ringClass: "ring-2 ring-[#F5B301]",
    borderTop: "border-t-2 border-t-[#F5B301]",
    heightClass: "h-28 sm:h-36",
    badgeText: "text-[#1A1405]",
    delay: 0.38,
  },
  2: {
    badgeBg: "#B4BBC6",
    ringClass: "ring-2 ring-[#B4BBC6]",
    borderTop: "border-t-2 border-t-[#B4BBC6]",
    heightClass: "h-24 sm:h-28",
    badgeText: "text-[#111318]",
    delay: 0.21,
  },
  3: {
    badgeBg: "#D08A4E",
    ringClass: "ring-2 ring-[#D08A4E]",
    borderTop: "border-t-2 border-t-[#D08A4E]",
    heightClass: "h-20 sm:h-24",
    badgeText: "text-[#1A1405]",
    delay: 0.04,
  },
};

function resolveLevel(entry: PublicUserSummary): number {
  const fromXp = Math.floor(Math.max(0, entry.total_xp || 0) / 100);
  return Math.max(1, entry.level || fromXp || 1);
}

function rankEntries(
  entries: PublicUserSummary[],
  metricCfg: MetricConfig
): Array<{ entry: PublicUserSummary; score: number; rank: number }> {
  const sorted = entries
    .slice(0, 200)
    .map((entry, idx) => ({ entry, idx, score: metricCfg.readScore(entry) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.entry.problems_solved || 0) - (a.entry.problems_solved || 0) ||
        (b.entry.total_xp || 0) - (a.entry.total_xp || 0) ||
        (b.entry.streak_days || 0) - (a.entry.streak_days || 0) ||
        a.idx - b.idx
    );

  return sorted.map((item, i) => ({
    entry: item.entry,
    score: item.score,
    rank: i + 1,
  }));
}

function MetricIcon({ metric, className = "w-3.5 h-3.5" }: { metric: LeaderboardMetric; className?: string }) {
  if (metric === "streak") return <Flame className={className} />;
  if (metric === "solved") return <Target className={className} />;
  return <Zap className={className} />;
}

interface LeaderboardBoardProps {
  entries: PublicUserSummary[];
  viewerUserId?: string | null;
  socialCounts?: {
    mutual: number;
    following: number;
    followers: number;
  };
}

/** Podium + Auto-Paginating Ranked List Below Podium + Sticky 3D Interactive Lanyard ID Card. */
export default function LeaderboardBoard({
  entries,
  viewerUserId,
  socialCounts,
}: LeaderboardBoardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [metric, setMetric] = useState<LeaderboardMetric>("streak");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const activeMetric = METRICS.find((m) => m.id === metric) ?? METRICS[0];
  const ranked = useMemo(() => rankEntries(entries, activeMetric), [entries, activeMetric]);

  const podiumTop = ranked.slice(0, 3);
  const podiumDisplay =
    podiumTop.length >= 3
      ? [
          { item: podiumTop[1], slotRank: 2 as const },
          { item: podiumTop[0], slotRank: 1 as const },
          { item: podiumTop[2], slotRank: 3 as const },
        ]
      : podiumTop.length === 2
      ? [
          { item: podiumTop[1], slotRank: 2 as const },
          { item: podiumTop[0], slotRank: 1 as const },
        ]
      : podiumTop.length === 1
      ? [{ item: podiumTop[0], slotRank: 1 as const }]
      : [];

  const restRows = ranked.slice(3);
  const visibleRestCount = Math.max(0, visibleLimit - podiumTop.length);
  const visibleRest = restRows.slice(0, visibleRestCount);
  const hasMoreRows = visibleRest.length < restRows.length;

  useEffect(() => {
    if (!hasMoreRows || !sentinelRef.current || typeof IntersectionObserver === "undefined") return;
    const el = sentinelRef.current;
    const observer = new IntersectionObserver(
      (entriesObs) => {
        if (entriesObs[0]?.isIntersecting) {
          setVisibleLimit((prev) => Math.min(ranked.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: "220px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreRows, ranked.length]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const viewerRanked = useMemo(() => {
    if (!viewerUserId) return null;
    return ranked.find((r) => r.entry.id === viewerUserId) || null;
  }, [ranked, viewerUserId]);

  const cardTarget = viewerRanked || ranked[0] || null;
  const cardTargetId = cardTarget?.entry.id || null;

  const allMetricRanks = useMemo(() => {
    if (!cardTargetId) return { streak: null, solved: null, xp: null };
    const findRank = (cfg: MetricConfig) =>
      rankEntries(entries, cfg).find((r) => r.entry.id === cardTargetId)?.rank ?? null;
    return {
      streak: findRank(METRICS[0]),
      solved: findRank(METRICS[1]),
      xp: findRank(METRICS[2]),
    };
  }, [entries, cardTargetId]);

  if (ranked.length === 0) {
    return (
      <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-10 text-center space-y-2">
        <Trophy className="w-7 h-7 mx-auto text-[#D5FF38]" />
        <p className="text-sm font-bold text-slate-900 dark:text-white">No leaderboard rankings yet</p>
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          Sign in and follow peers to compare streaks, solved questions, and XP on the podium.
        </p>
      </section>
    );
  }

  const shownCount = Math.min(ranked.length, podiumTop.length + visibleRest.length);

  return (
    <div className="space-y-4">
      {/* Top Metric Switcher Pills & Live Paged Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {METRICS.map((m) => {
            const active = metric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMetric(m.id);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer border ${
                  active
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-[#D5FF38] dark:text-black dark:border-[#D5FF38]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400 dark:bg-[#18191E] dark:text-neutral-300 dark:border-[#262830] dark:hover:border-[#D5FF38]"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 tabular-nums">
          {shownCount} of {ranked.length} learners
        </span>
      </div>

      {/* Main Two-Column Grid: Left Podium + All Ranked Learners (8 cols) | Right Sticky Interactive ID Card (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 rounded-[24px] bg-white dark:bg-[#101114] border border-slate-200 dark:border-[#262830] overflow-hidden">
          {/* Podium Stage (Top 3) */}
          <div className="px-4 sm:px-8 pt-7 pb-0 bg-gradient-to-b from-slate-50 to-white dark:from-[#16181E] dark:to-[#101114] border-b border-slate-200 dark:border-[#22242D]">
            <div
              className={`grid gap-3 sm:gap-5 items-end max-w-2xl mx-auto ${
                podiumDisplay.length === 3
                  ? "grid-cols-3"
                  : podiumDisplay.length === 2
                  ? "grid-cols-2 max-w-md"
                  : "grid-cols-1 max-w-[220px]"
              }`}
            >
              {podiumDisplay.map(({ item, slotRank }) => {
                const style = PODIUM_STYLES[slotRank];
                const isFirst = slotRank === 1;
                const { entry, score } = item;
                const handle = deriveDisplayHandle(entry.username, entry.full_name, entry.id, entry.handle);

                return (
                  <motion.div
                    key={`${metric}-${entry.id}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 26, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 310, damping: 22, delay: style.delay }
                    }
                    className="min-w-0"
                  >
                    <Link
                      href={publicProfilePath(entry)}
                      className="flex flex-col items-center text-center min-w-0 group"
                    >
                      {isFirst ? (
                        <motion.div
                          initial={shouldReduceMotion ? false : { opacity: 0, y: -10, scale: 0.5 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 380, damping: 16, delay: style.delay + 0.16 }
                          }
                          className="mb-1.5 flex items-center justify-center"
                        >
                          <Crown className="w-6 h-6 text-[#F5B301] fill-[#F5B301]" />
                        </motion.div>
                      ) : (
                        <div className="h-7" aria-hidden="true" />
                      )}

                      <div className="relative inline-flex">
                        <div className={`rounded-full p-0.5 ${style.ringClass}`}>
                          <PeerAvatar
                            src={entry.avatar_url}
                            name={entry.full_name}
                            sizeClass={isFirst ? "w-16 h-16 sm:w-20 sm:h-20" : "w-14 h-14 sm:w-16 sm:h-16"}
                            textClass={isFirst ? "text-lg sm:text-xl" : "text-sm sm:text-base"}
                          />
                        </div>
                        <span
                          style={{ backgroundColor: style.badgeBg }}
                          className={`absolute -top-1 -right-1 w-6 h-6 rounded-full border-2 border-white dark:border-[#101114] flex items-center justify-center text-[11px] font-black tabular-nums ${style.badgeText}`}
                        >
                          {item.rank}
                        </span>
                      </div>

                      <p className="mt-2.5 w-full text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate group-hover:text-[#D5FF38] transition-colors">
                        {entry.full_name}
                      </p>
                      {handle && (
                        <p className="w-full text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                          @{handle}
                        </p>
                      )}

                      <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-extrabold text-slate-800 dark:text-[#D5FF38] tabular-nums">
                        <MetricIcon metric={metric} className="w-3.5 h-3.5" />
                        <span>{activeMetric.formatValue(score)}</span>
                      </span>

                      <motion.div
                        initial={shouldReduceMotion ? false : { scaleY: 0.25, opacity: 0.4 }}
                        animate={{ scaleY: 1, opacity: 1 }}
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { duration: 0.36, ease: [0.22, 1, 0.36, 1], delay: style.delay + 0.04 }
                        }
                        style={{ transformOrigin: "bottom" }}
                        className={`mt-3 w-full ${style.heightClass} ${style.borderTop} rounded-t-[16px] bg-gradient-to-b from-slate-100 to-slate-200 dark:from-[#262934] dark:to-[#15171D] border-x border-slate-200 dark:border-[#2B2E3A] flex flex-col items-center justify-between py-2.5 px-2 relative overflow-hidden`}
                      >
                        <span
                          aria-hidden="true"
                          className="text-3xl sm:text-4xl font-black text-slate-300 dark:text-[#353947] select-none leading-none mt-1"
                        >
                          {item.rank}
                        </span>

                        <span className="px-2.5 py-1 rounded-full bg-slate-900 dark:bg-[#0D0E12] border border-slate-800 dark:border-[#2C2F3A] text-[10.5px] font-bold text-white tabular-nums whitespace-nowrap">
                          {activeMetric.secondaryValue(entry)}
                        </span>
                      </motion.div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* All Remaining Learners (#4+) Ranked Below Podium (Auto-Paginating on Scroll) */}
          {restRows.length > 0 ? (
            <div role="list" aria-label="Leaderboard rankings" className="divide-y divide-slate-100 dark:divide-[#1F2128]">
              {visibleRest.map((item, rowIdx) => {
                const { entry, score, rank } = item;
                const isSelf = viewerUserId === entry.id;
                const handle = deriveDisplayHandle(entry.username, entry.full_name, entry.id, entry.handle);
                const level = resolveLevel(entry);
                const rowDelay = shouldReduceMotion ? 0 : Math.min(0.88, 0.48 + (rowIdx % PAGE_SIZE) * 0.04);

                return (
                  <motion.div
                    key={`${metric}-row-${entry.id}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.28, ease: [0.22, 1, 0.36, 1], delay: rowDelay }
                    }
                  >
                    <Link
                      href={publicProfilePath(entry)}
                      role="listitem"
                      className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 transition-colors ${
                        isSelf
                          ? "bg-lime-50 dark:bg-[#191E10]"
                          : "hover:bg-slate-50 dark:hover:bg-[#17181E]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 text-center text-sm font-bold text-slate-500 dark:text-neutral-400 tabular-nums shrink-0">
                          {rank}
                        </span>
                        <PeerAvatar src={entry.avatar_url} name={entry.full_name} sizeClass="w-9 h-9" textClass="text-xs" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {entry.full_name}
                            </span>
                            {isSelf && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-200 dark:bg-[#232A12] text-slate-900 dark:text-[#D5FF38] shrink-0">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                            @{handle} · Level {level}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-800 dark:text-[#D5FF38] tabular-nums shrink-0">
                        <MetricIcon metric={metric} className="w-3.5 h-3.5" />
                        <span>{activeMetric.formatValue(score)}</span>
                      </span>
                    </Link>
                  </motion.div>
                );
              })}

              {hasMoreRows && (
                <div ref={sentinelRef} className="px-4 py-3.5 flex justify-center bg-white dark:bg-[#101114]">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => Math.min(ranked.length, prev + PAGE_SIZE))}
                    className="px-4 py-1.5 rounded-full text-xs font-bold border border-slate-200 dark:border-[#2C2E38] text-slate-700 dark:text-neutral-200 hover:border-[#D5FF38] cursor-pointer transition-colors"
                  >
                    Load more ({restRows.length - visibleRest.length} remaining)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="px-4 py-4 text-center text-xs font-medium text-slate-500 dark:text-neutral-400">
              All ranked learners currently sit on the podium above.
            </div>
          )}
        </section>

        {/* Right Column: Sticky Interactive 3D Lanyard ID Card */}
        <div data-testid="sticky-id-card-column" className="lg:col-span-4 lg:sticky lg:top-20">
          <InteractiveIdCard
            entry={cardTarget?.entry || null}
            rank={cardTarget?.rank || null}
            level={cardTarget ? resolveLevel(cardTarget.entry) : 1}
            metricRanks={allMetricRanks}
            socialCounts={socialCounts}
            isGuestPreview={!viewerRanked && Boolean(cardTarget)}
          />
        </div>
      </div>

      {/* Floating Scroll-to-Top Action */}
      {showScrollTop && (
        <button
          type="button"
          aria-label="Scroll to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-20 md:bottom-6 right-5 z-40 w-11 h-11 rounded-full bg-[#D5FF38] hover:bg-[#c5ef2a] text-black border border-black/15 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
        >
          <ArrowUp className="w-5 h-5 stroke-[2.4]" />
        </button>
      )}
    </div>
  );
}
