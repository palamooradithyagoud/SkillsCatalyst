"use client";

import React, { useState } from "react";
import Image from "next/image";
import type { GroupedTechNewsSource } from "@/types/tech_news";

interface TechNewsSourceCircleProps {
  source: GroupedTechNewsSource;
  onClick: () => void;
  hasUnviewed?: boolean;
  unwatchedCount?: number;
  size?: "sm" | "lg";
}

export const TechNewsSourceCircle: React.FC<TechNewsSourceCircleProps> = ({
  source,
  onClick,
  hasUnviewed = true,
  unwatchedCount,
  size = "sm",
}) => {
  const [imgError, setImgError] = useState(false);
  const totalCount = source.stories?.length || 0;
  const displayCount = unwatchedCount !== undefined ? unwatchedCount : totalCount;
  const ringSizeClass =
    size === "lg" ? "w-[54px] h-[54px] sm:w-[60px] sm:h-[60px]" : "w-11 h-11 sm:w-12 sm:h-12";
  const labelWidthClass =
    size === "lg" ? "max-w-[64px] sm:max-w-[70px]" : "max-w-[54px] sm:max-w-[58px]";

  // Extract initials for fallback
  const initials = source.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 flex-shrink-0 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] rounded-xl p-0.5 transition-opacity active:scale-95 ${
        hasUnviewed ? "" : "opacity-75 hover:opacity-100"
      }`}
      title={`${source.name} - ${displayCount} ${hasUnviewed ? "unwatched" : "watched"} ${totalCount === 1 ? "story" : "stories"}`}
    >
      {/* Circle with FramerStory Gradient Ring (Compact Icon Size) */}
      <div className="relative">
        <div
          className={`sc-fs-thumb-ring ${ringSizeClass} rounded-full p-[2px] ${
            hasUnviewed
              ? "bg-gradient-to-tr from-[#D5FF38] via-[#4ADE80] to-[#22D3EE] shadow-[0_0_12px_rgba(213,255,56,0.28)] group-hover:shadow-[0_0_16px_rgba(213,255,56,0.48)]"
              : "bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/15"
          }`}
        >
          <div className="w-full h-full rounded-full bg-white dark:bg-[#1D1D1D] p-[1.5px] flex items-center justify-center overflow-hidden">
            {source.logo_url && !imgError ? (
              <Image
                src={source.logo_url}
                alt={source.name}
                width={44}
                height={44}
                onError={() => setImgError(true)}
                className="w-full h-full object-contain rounded-full p-0.5 transition-opacity duration-200"
                unoptimized
              />
            ) : (
              <div className="w-full h-full rounded-full bg-[#1D1D1D] dark:bg-[#27272A] border border-white/15 flex items-center justify-center text-[10px] font-black tracking-wider text-[#D5FF38]">
                {initials || "SC"}
              </div>
            )}
          </div>
        </div>

        {/* Story Count Pill Badge: only shown if there are unwatched stories */}
        {hasUnviewed && displayCount > 0 && (
          <span className="absolute -bottom-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#D5FF38] border border-white dark:border-[#1D1D1D] text-[8.5px] font-black text-[#111315] flex items-center justify-center shadow-xs animate-in zoom-in-50 duration-200">
            {displayCount}
          </span>
        )}
      </div>

      {/* Company Name Label */}
      <span
        className={`text-[10.5px] sm:text-[11px] font-semibold ${labelWidthClass} truncate tracking-tight text-center transition-colors ${
          hasUnviewed
            ? "text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-[#D5FF38]"
            : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300"
        }`}
      >
        {source.name}
      </span>
    </button>
  );
};
