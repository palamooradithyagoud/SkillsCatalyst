"use client";

import React from "react";
import { ArrowUpRight } from "lucide-react";
import { TaskMetrics, TaskView } from "@/types/task";

interface TaskDashboardOverviewProps {
  metrics: TaskMetrics;
  upcomingCount?: number;
  onViewChange?: (view: TaskView) => void;
  activeView?: string;
}

const DECORATIVE_CAPSULES = [
  { heightClass: "h-12 sm:h-16", offsetClass: "hidden sm:block self-end translate-y-2" },
  { heightClass: "h-16 sm:h-28", offsetClass: "self-center -translate-y-2" },
  { heightClass: "h-10 sm:h-14", offsetClass: "self-end translate-y-3" },
  { heightClass: "h-18 sm:h-28", offsetClass: "self-center -translate-y-1" },
  { heightClass: "h-14 sm:h-24", offsetClass: "self-end translate-y-1" },
] as const;

export default function TaskDashboardOverview({
  metrics,
  upcomingCount = 0,
  onViewChange,
  activeView = "all",
}: TaskDashboardOverviewProps) {
  const {
    dueTodayCount,
    overdueCount,
    completedCount,
    totalCount,
    completionPercentage,
  } = metrics;

  const remainingCount = Math.max(0, totalCount - completedCount);

  const manageSubtitle =
    totalCount === 0
      ? "Add your first task to start"
      : remainingCount === 0
        ? "All tasks completed"
        : overdueCount > 0
          ? `${remainingCount} left, ${overdueCount} past due`
          : `${remainingCount} remaining (${completionPercentage}% done)`;

  const upcomingSubtitle =
    upcomingCount === 0 ? "Nothing scheduled ahead" : "Scheduled after today";

  const todaySubtitle =
    overdueCount > 0
      ? `${overdueCount} past due`
      : dueTodayCount === 0
        ? "Clear for today"
        : "Due before midnight";

  return (
    <div
      className="w-full grid grid-cols-2 gap-3 sm:gap-4"
      data-testid="task-overview-bento"
    >
      {/* ── Top Wide Hero Card: Manage your tasks ── */}
      <button
        type="button"
        onClick={() => onViewChange?.("all")}
        aria-pressed={activeView === "all"}
        aria-label={`Manage your tasks: ${completedCount} of ${totalCount} completed`}
        data-testid="overview-card-manage"
        className="col-span-2 relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-[#2F6BFF] bg-gradient-to-br from-[#2760F3] via-[#2F6BFF] to-[#3B77FF] px-4 py-4 sm:px-6 sm:py-5 text-left text-white shadow-[0_12px_32px_rgba(47,107,255,0.28)] hover:shadow-[0_16px_38px_rgba(47,107,255,0.36)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        {/* Subtle decorative rounded capsule silhouettes matching the visual rhythm */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute right-3 sm:right-8 inset-y-2 flex items-center gap-2 sm:gap-3.5 opacity-90"
        >
          {DECORATIVE_CAPSULES.map((capsule, idx) => (
            <span
              key={idx}
              className={`w-6 sm:w-9 rounded-full bg-white/15 ${capsule.heightClass} ${capsule.offsetClass}`}
            />
          ))}
        </div>

        {/* Header Row */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <span className="text-[14px] sm:text-lg font-semibold tracking-tight text-white/95">
            Manage your tasks
          </span>
          <span
            aria-hidden="true"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#EBFF9E] text-[#111315] flex items-center justify-center shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105"
          >
            <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>

        {/* Primary Metric + Concise Status */}
        <div className="relative z-10 mt-3 sm:mt-4 pr-28 sm:pr-52">
          <div className="text-[32px] sm:text-[42px] font-bold leading-none tracking-tight tabular-nums text-white">
            {completedCount}/{totalCount}
          </div>
          <p className="mt-2 sm:mt-2.5 text-xs sm:text-sm font-medium text-white/90 leading-snug">
            {manageSubtitle}
          </p>
        </div>
      </button>

      {/* ── Bottom Left Card: Upcoming Task (Pastel Lime) ── */}
      <button
        type="button"
        onClick={() => onViewChange?.("upcoming")}
        aria-pressed={activeView === "upcoming"}
        aria-label={`Filter by ${upcomingCount} upcoming tasks`}
        data-testid="overview-card-upcoming"
        className={`relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-[#EBFF9E] text-[#111315] p-3.5 sm:p-5 text-left flex flex-col justify-between min-h-[126px] sm:min-h-[148px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EBFF9E] focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
          activeView === "upcoming"
            ? "ring-2 ring-[#EBFF9E] ring-offset-2 ring-offset-black"
            : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-[13px] sm:text-base font-semibold leading-snug text-[#111315]">
            Upcoming Task
          </span>
          <span
            aria-hidden="true"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#141518] text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
          >
            <ArrowUpRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] stroke-[2.2] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>

        <div className="mt-4 sm:mt-6">
          <div className="text-[28px] sm:text-[36px] font-bold leading-none tracking-tight tabular-nums text-[#111315]">
            {upcomingCount}
          </div>
          <p className="mt-1.5 text-[11px] sm:text-[13px] font-medium text-[#111315]/75 leading-tight truncate">
            {upcomingSubtitle}
          </p>
        </div>
      </button>

      {/* ── Bottom Right Card: Due Today (Crisp White) ── */}
      <button
        type="button"
        onClick={() => onViewChange?.("today")}
        aria-pressed={activeView === "today"}
        aria-label={`Filter by ${dueTodayCount} tasks due today`}
        data-testid="overview-card-today"
        className={`relative overflow-hidden rounded-[22px] sm:rounded-[28px] bg-white text-[#111315] p-3.5 sm:p-5 text-left flex flex-col justify-between min-h-[126px] sm:min-h-[148px] border border-slate-200/80 dark:border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.22)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black ${
          activeView === "today"
            ? "ring-2 ring-white ring-offset-2 ring-offset-black"
            : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="text-[13px] sm:text-base font-semibold leading-snug text-[#111315]">
            Due Today
          </span>
          <span
            aria-hidden="true"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#141518] text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
          >
            <ArrowUpRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] stroke-[2.2] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>

        <div className="mt-4 sm:mt-6">
          <div className="text-[28px] sm:text-[36px] font-bold leading-none tracking-tight tabular-nums text-[#111315]">
            {dueTodayCount}
          </div>
          <p className="mt-1.5 text-[11px] sm:text-[13px] font-medium text-[#111315]/70 leading-tight truncate">
            {todaySubtitle}
          </p>
        </div>
      </button>
    </div>
  );
}
